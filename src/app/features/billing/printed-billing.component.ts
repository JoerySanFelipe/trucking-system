import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { TmsService } from '../../core/services/tms.service';
import { BillingStore } from '../../core/application/stores/billing.store';
import { DispatchStore } from '../../core/application/stores/dispatch.store';
import { BillingBatch, PaymentRecord } from '../../core/models';
import { CargillBillingExcelBuilder } from '../../core/infrastructure/export';
import { ModalTeleportDirective } from '../../shared/directives/modal-teleport.directive';

type LifecycleFilter = 'ALL' | 'BILLED' | 'RECEIVED' | 'PAID' | 'SHORT_PAID' | 'EXHIBIT';

@Component({
  selector: 'app-printed-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ModalTeleportDirective],
  template: `
    <div class="w-full space-y-6 animate-fade-in-up">
      <!-- Header -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold text-slate-900 tracking-tight">Billing Statements &amp; Settlements</h1>
          <p class="text-sm text-slate-500 mt-1">
            Track billing lifecycle from client delivery (Billed), acknowledgment (Received), payment checks, through exhibit reconciliations.
          </p>
        </div>
        <div class="flex items-center gap-2">
          <a routerLink="/completed-trips" class="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5 shadow-sm">
            <span class="material-symbols-outlined text-[16px]">add_box</span>
            <span>Create New SOA Batch</span>
          </a>
        </div>
      </div>

      <!-- Lifecycle Stage Tabs -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          (click)="setLifecycleTab('ALL')"
          [ngClass]="activeLifecycleTab() === 'ALL' ? 'bg-slate-900 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span>All Statements</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeLifecycleTab() === 'ALL' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-600'">
            {{ allBatchesCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setLifecycleTab('BILLED')"
          [ngClass]="activeLifecycleTab() === 'BILLED' ? 'bg-blue-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-blue-400"></span>
          <span>1. Billed / Sent</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeLifecycleTab() === 'BILLED' ? 'bg-blue-700 text-white' : 'bg-blue-50 text-blue-700'">
            {{ billedCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setLifecycleTab('RECEIVED')"
          [ngClass]="activeLifecycleTab() === 'RECEIVED' ? 'bg-indigo-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-indigo-400"></span>
          <span>2. Received by Client</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeLifecycleTab() === 'RECEIVED' ? 'bg-indigo-700 text-white' : 'bg-indigo-50 text-indigo-700'">
            {{ receivedCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setLifecycleTab('PAID')"
          [ngClass]="activeLifecycleTab() === 'PAID' ? 'bg-emerald-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>3. Paid in Full</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeLifecycleTab() === 'PAID' ? 'bg-emerald-700 text-white' : 'bg-emerald-50 text-emerald-700'">
            {{ paidCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setLifecycleTab('SHORT_PAID')"
          [ngClass]="activeLifecycleTab() === 'SHORT_PAID' ? 'bg-amber-600 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-amber-400"></span>
          <span>Discrepancy / Short Paid</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeLifecycleTab() === 'SHORT_PAID' ? 'bg-amber-700 text-white' : 'bg-amber-50 text-amber-700'">
            {{ shortPaidCount() }}
          </span>
        </button>

        <button
          type="button"
          (click)="setLifecycleTab('EXHIBIT')"
          [ngClass]="activeLifecycleTab() === 'EXHIBIT' ? 'bg-teal-700 text-white font-bold shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'"
          class="px-3.5 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer">
          <span class="material-symbols-outlined text-[14px]">library_add</span>
          <span>Exhibit Billings</span>
          <span class="badge text-[10px] px-1.5 py-0.5" [ngClass]="activeLifecycleTab() === 'EXHIBIT' ? 'bg-teal-800 text-white' : 'bg-teal-50 text-teal-800'">
            {{ exhibitCount() }}
          </span>
        </button>
      </div>

      <!-- Filters Strip -->
      <div class="card p-4 flex flex-col md:flex-row gap-4 justify-between items-center bg-slate-50 border-b border-slate-200">
        <div class="flex flex-wrap gap-3 flex-1 items-center">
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
          <select [ngModel]="searchPaymentStatus()" (ngModelChange)="searchPaymentStatus.set($event)" class="form-input text-xs w-44">
            <option value="">All Payment Levels</option>
            <option value="UNPAID">Unpaid</option>
            <option value="UNDERPAID">Underpaid / Partial</option>
            <option value="PAID">Fully Paid</option>
          </select>
          <button (click)="clearFilters()" class="btn-secondary text-xs px-3 py-1.5" *ngIf="searchBillingNumber() || searchClient() || searchPaymentStatus()">Clear Filters</button>
        </div>
      </div>

      <!-- Table Area -->
      <div class="card overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div class="flex items-center gap-3">
            <h2 class="text-base font-bold text-slate-900">Statements Directory</h2>
            <span class="badge badge-brand">{{ filteredBatches().length }} statements</span>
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
                <!-- Col 1: Billing Number & Exhibit Badge -->
                <td>
                  <div class="flex flex-col">
                    <a [routerLink]="['/printed-billing', batch.id]" class="font-bold text-slate-900 font-mono text-sm hover:text-brand-600 hover:underline inline-flex items-center gap-1.5">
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
                    {{ batch.customerAddress || 'Pulilan, Bulacan' }}
                  </div>
                </td>

                <!-- Col 3: Period -->
                <td class="text-xs text-slate-600 font-mono">{{ batch.billingPeriod }}</td>

                <!-- Col 4: Sent / Creation Date -->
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

                <!-- Col 8: Amount Paid & Balance -->
                <td class="text-right font-mono text-xs tabular-nums">
                  <div class="font-bold text-emerald-600">₱{{ billingStore.getAmountPaid(batch.id) | number:'1.2-2' }}</div>
                  <div *ngIf="billingStore.getBalanceDue(batch) > 0" class="text-[10px] font-semibold text-rose-600">
                    Bal: ₱{{ billingStore.getBalanceDue(batch) | number:'1.2-2' }}
                  </div>
                </td>

                <!-- Col 9: Status Pill -->
                <td class="text-center">
                  <div class="flex flex-col items-center gap-1">
                    <span class="badge text-[10px] font-bold tracking-wider uppercase inline-flex items-center gap-1"
                      [ngClass]="{
                        'bg-blue-100 text-blue-800 border border-blue-200': batch.status === 'BILLED' || batch.status === 'SUBMITTED',
                        'bg-indigo-100 text-indigo-800 border border-indigo-200': batch.status === 'RECEIVED',
                        'bg-emerald-100 text-emerald-800 border border-emerald-200': batch.status === 'PAID',
                        'bg-amber-100 text-amber-800 border border-amber-200': batch.status === 'SHORT_PAID',
                        'badge-neutral': batch.status === 'DRAFT'
                      }">
                      <span class="w-1.5 h-1.5 rounded-full"
                        [ngClass]="{
                          'bg-blue-500': batch.status === 'BILLED' || batch.status === 'SUBMITTED',
                          'bg-indigo-500': batch.status === 'RECEIVED',
                          'bg-emerald-500': batch.status === 'PAID',
                          'bg-amber-500': batch.status === 'SHORT_PAID',
                          'bg-slate-400': batch.status === 'DRAFT'
                        }"></span>
                      <span>{{ getStatusLabel(batch.status) }}</span>
                    </span>
                  </div>
                </td>

                <!-- Col 10: Actions -->
                <td class="text-right space-x-1.5">
                  <div class="flex items-center justify-end gap-1.5">
                    <!-- 1-Click Cargill Excel Export -->
                    <button 
                      (click)="downloadCargillExcel(batch)" 
                      class="btn-secondary text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 text-xs px-2.5 py-1.5 flex items-center gap-1 cursor-pointer" 
                      title="Download Official Cargill Billing Summary Excel (.xlsx)">
                      <span class="material-symbols-outlined text-[15px] text-emerald-600">table_view</span>
                      <span class="font-bold text-[11px]">Excel</span>
                    </button>

                    <!-- Mark as Received by Client (if Billed / Submitted) -->
                    <button 
                      *ngIf="batch.status === 'BILLED' || batch.status === 'SUBMITTED'"
                      (click)="openReceivedModal(batch)" 
                      class="btn-secondary text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 text-xs px-2 py-1.5 flex items-center gap-1 cursor-pointer" 
                      title="Mark as Received / Acknowledged by Cargill">
                      <span class="material-symbols-outlined text-[15px]">mark_email_read</span>
                      <span class="hidden xl:inline text-[11px] font-semibold">Received</span>
                    </button>

                    <!-- Record Payment (if not fully paid) -->
                    <button 
                      (click)="openPaymentModal(batch)" 
                      *ngIf="batch.status !== 'PAID' && billingStore.getPaymentStatus(batch) !== 'PAID'" 
                      class="btn-primary text-xs px-2.5 py-1.5 flex items-center gap-1 cursor-pointer shadow-sm" 
                      title="Record Check or Deposit Payment">
                      <span class="material-symbols-outlined text-[15px]">payments</span>
                      <span class="text-[11px] font-bold">Pay</span>
                    </button>

                    <!-- View Statement Detail -->
                    <a [routerLink]="['/printed-billing', batch.id]" class="btn-secondary text-slate-700 hover:text-slate-900 text-xs px-2 py-1.5" title="View Statement Document">
                      <span class="material-symbols-outlined text-[15px]">visibility</span>
                    </a>
                  </div>
                </td>
              </tr>

              <tr *ngIf="paginatedBatches().length === 0">
                <td colspan="10" class="text-center py-12 text-slate-500 font-medium bg-slate-50/50">
                  <div class="mb-2">
                    <span class="material-symbols-outlined text-[36px] text-slate-300 mx-auto mb-2">receipt_long</span>
                    <span class="text-lg font-bold text-slate-700 block">No billing statements found</span>
                  </div>
                  <div class="text-sm">Try adjusting your filters or create a new billing batch from Completed Trips.</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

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
              Confirm that the client (<strong class="text-slate-900">{{ batch.client }}</strong>) has officially received and acknowledged receipt of 
              Statement of Account <strong class="text-indigo-700 font-mono">#{{ batch.billingNumber }}</strong>.
            </p>

            <div>
              <label class="form-label">Client Receipt Date <span class="text-rose-500">*</span></label>
              <input type="date" [(ngModel)]="clientReceivedDate" class="form-input w-full text-xs font-semibold" />
              <span class="form-hint">Date when Cargill acknowledged receipt of the billing</span>
            </div>

            <div class="bg-indigo-50 rounded-lg p-3 text-[11px] text-indigo-800 space-y-1 border border-indigo-100">
              <div class="font-bold">Next Lifecycle Stage:</div>
              <div>This batch and all {{ batch.tripIds.length }} enclosed trips will transition to <strong>RECEIVED</strong> status, awaiting check/wire settlement.</div>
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
              <h2 class="text-lg font-bold text-slate-900 uppercase tracking-wide">Record Client Settlement</h2>
            </div>
            <button (click)="closePaymentModal()" class="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
          </div>
          
          <div class="p-6 space-y-6" *ngIf="activePaymentBatch">
            <!-- Billing Overview Strip -->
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
                <div class="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Already Paid</div>
                <div class="font-mono font-bold text-emerald-600 text-sm">₱{{ billingStore.getAmountPaid(activePaymentBatch.id) | number:'1.2-2' }}</div>
              </div>
              <div class="space-y-1 text-right border-l border-slate-200 pl-3">
                <div class="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Balance Due</div>
                <div class="font-mono font-bold text-rose-600 text-base leading-none mt-1">
                  ₱{{ billingStore.getBalanceDue(activePaymentBatch) | number:'1.2-2' }}
                </div>
              </div>
            </div>

            <!-- Payment Details -->
            <div class="space-y-4">
              <h3 class="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">
                Settlement Particulars
              </h3>
              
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
                  <p class="text-[10px] text-rose-500 mt-1" *ngIf="paymentForm.amountReceived !== undefined && paymentForm.amountReceived <= 0">
                    Amount must be greater than zero.
                  </p>
                </div>
                <div>
                  <label class="form-label">Payment Date <span class="text-rose-500">*</span></label>
                  <input type="date" [(ngModel)]="paymentForm.paymentDate" class="form-input w-full text-xs font-semibold" />
                  <p class="text-[10px] text-rose-500 mt-1" *ngIf="!paymentForm.paymentDate">Date is required.</p>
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
                <p class="text-[10px] text-rose-500 mt-1" *ngIf="!paymentForm.paymentMethod">Payment method is required.</p>
              </div>
            </div>

            <!-- Reference & Check Details -->
            <div class="space-y-4">
              <h3 class="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-baseline gap-2">
                Check / Reference Details 
                <span class="text-[10px] text-slate-400 normal-case tracking-normal font-normal">(Required for tracking &amp; audit)</span>
                <span class="text-rose-500">*</span>
              </h3>
              
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="text-xs font-medium text-slate-600 block mb-1">Check # / Ref Code</label>
                  <input 
                    type="text" 
                    [(ngModel)]="paymentForm.referenceCode" 
                    class="form-input w-full text-xs font-mono" 
                    placeholder="e.g. CHK-990421 or BDO-TXN-128" 
                  />
                </div>
                <div>
                  <label class="text-xs font-medium text-slate-600 block mb-1">Receipt / Proof URL (Optional)</label>
                  <input 
                    type="text" 
                    [(ngModel)]="paymentForm.receiptImageUrl" 
                    class="form-input w-full text-xs" 
                    placeholder="URL or scan reference" 
                  />
                </div>
              </div>
            </div>

            <div class="bg-amber-50 text-amber-900 p-3 rounded-xl border border-amber-200/70 text-xs flex gap-2.5 items-start">
              <span class="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">info</span>
              <div>
                If the amount received matches or exceeds the balance, this batch status will transition to <strong>PAID IN FULL</strong>.
                If underpaid, it will transition to <strong>SHORT PAID</strong> for Exhibit Billing / Reconciliation.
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
export class PrintedBillingComponent {
  billingStore = inject(BillingStore);
  dispatchStore = inject(DispatchStore);
  tmsService = inject(TmsService);
  router = inject(Router);
  Math = Math;

  // Lifecycle Tab
  activeLifecycleTab = signal<LifecycleFilter>('ALL');

  // Search & Filter State
  searchBillingNumber = signal('');
  searchClient = signal('');
  searchPaymentStatus = signal('');

  // Pagination State
  currentPage = signal(1);
  pageSize = signal(15);

  // Mark Received Modal State
  isReceivedModalOpen = signal(false);
  activeReceivedBatch: BillingBatch | null = null;
  clientReceivedDate = '';

  // Payment Modal State
  isPaymentModalOpen = signal(false);
  activePaymentBatch: BillingBatch | null = null;
  paymentForm: Partial<PaymentRecord> = {};

  // Computed Counters for Tabs
  allBatchesCount = computed(() => this.billingStore.submittedBatches().length);

  billedCount = computed(() => 
    this.billingStore.submittedBatches().filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED').length
  );

  receivedCount = computed(() => 
    this.billingStore.submittedBatches().filter(b => b.status === 'RECEIVED').length
  );

  paidCount = computed(() => 
    this.billingStore.submittedBatches().filter(b => b.status === 'PAID').length
  );

  shortPaidCount = computed(() => 
    this.billingStore.submittedBatches().filter(b => b.status === 'SHORT_PAID' || this.billingStore.getPaymentStatus(b) === 'UNDERPAID').length
  );

  exhibitCount = computed(() => 
    this.billingStore.submittedBatches().filter(b => b.isExhibit === true).length
  );

  availableClients = computed(() => {
    const clients = new Set<string>();
    this.billingStore.submittedBatches().forEach(b => {
      if (b.client) clients.add(b.client);
    });
    return Array.from(clients).sort();
  });

  filteredBatches = computed(() => {
    let batches = this.billingStore.submittedBatches();
    const tab = this.activeLifecycleTab();
    const billingNum = this.searchBillingNumber().trim().toLowerCase();
    const client = this.searchClient().trim();
    const payStatus = this.searchPaymentStatus();

    // 1. Filter by Lifecycle Tab
    if (tab === 'BILLED') {
      batches = batches.filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED');
    } else if (tab === 'RECEIVED') {
      batches = batches.filter(b => b.status === 'RECEIVED');
    } else if (tab === 'PAID') {
      batches = batches.filter(b => b.status === 'PAID');
    } else if (tab === 'SHORT_PAID') {
      batches = batches.filter(b => b.status === 'SHORT_PAID' || this.billingStore.getPaymentStatus(b) === 'UNDERPAID');
    } else if (tab === 'EXHIBIT') {
      batches = batches.filter(b => b.isExhibit === true);
    }

    // 2. Filter by search fields
    if (billingNum) {
      batches = batches.filter(b => b.billingNumber.toLowerCase().includes(billingNum));
    }
    if (client) {
      batches = batches.filter(b => b.client === client);
    }
    if (payStatus) {
      batches = batches.filter(b => this.billingStore.getPaymentStatus(b) === payStatus);
    }

    // Sort newest first
    return [...batches].sort((a, b) => b.id.localeCompare(a.id));
  });

  paginatedBatches = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredBatches().slice(start, start + this.pageSize());
  });

  totalPages = computed(() => Math.ceil(this.filteredBatches().length / this.pageSize()) || 1);

  setLifecycleTab(tab: LifecycleFilter) {
    this.activeLifecycleTab.set(tab);
    this.currentPage.set(1);
  }

  clearFilters() {
    this.searchBillingNumber.set('');
    this.searchClient.set('');
    this.searchPaymentStatus.set('');
    this.currentPage.set(1);
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'BILLED':
      case 'SUBMITTED':
        return 'BILLED / SENT';
      case 'RECEIVED':
        return 'RECEIVED BY CLIENT';
      case 'PAID':
        return 'PAID IN FULL';
      case 'SHORT_PAID':
        return 'SHORT PAID';
      case 'DRAFT':
        return 'DRAFT';
      default:
        return status;
    }
  }

  // 1-Click Cargill Excel Generator
  async downloadCargillExcel(batch: BillingBatch) {
    const batchTrips = this.dispatchStore.trips().filter(t => 
      (batch.tripIds || []).includes(t.id) || t.billingBatchId === batch.id
    );
    await CargillBillingExcelBuilder.buildAndDownload(batch, batchTrips);
  }

  // Mark Received Modal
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

  // Payment Modal Logic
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

  hasValidEvidence(): boolean {
    if (this.paymentForm.paymentMethod === 'Cash') return true;
    const hasRef = !!this.paymentForm.referenceCode && this.paymentForm.referenceCode.trim().length > 0;
    const hasImg = !!this.paymentForm.receiptImageUrl && this.paymentForm.receiptImageUrl.trim().length > 0;
    return hasRef || hasImg;
  }

  isPaymentFormValid(): boolean {
    const amountValid = !!this.paymentForm.amountReceived && this.paymentForm.amountReceived > 0;
    const dateValid = !!this.paymentForm.paymentDate;
    const methodValid = !!this.paymentForm.paymentMethod;
    
    return amountValid && dateValid && methodValid && this.hasValidEvidence();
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
