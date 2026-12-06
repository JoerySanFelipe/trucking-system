import { Component, inject, computed, signal, OnInit, AfterViewInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TmsService } from '../../core/services/tms.service';
import { BillingStore } from '../../core/application/stores/billing.store';
import { DispatchStore } from '../../core/application/stores/dispatch.store';
import { BillingBatch, PaymentRecord } from '../../core/models';
import { CargillBillingExcelBuilder } from '../../core/infrastructure/export';
import { ModalTeleportDirective } from '../../shared/directives/modal-teleport.directive';

@Component({
  selector: 'app-printed-billing-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ModalTeleportDirective],
  template: `
    <div class="min-h-screen bg-slate-100 p-4 md:p-8 animate-fade-in-up print:p-0 print:bg-white print:min-h-0">
      
      <!-- Back Navigation / Workspace Context (Hidden in Print) -->
      <div class="max-w-[1100px] mx-auto mb-6 flex items-center justify-between print:hidden">
        <a [routerLink]="batch()?.status === 'PAID' ? '/paid-billings' : '/billings'" class="text-sm font-bold text-slate-500 hover:text-brand-600 inline-flex items-center gap-1.5 transition-colors cursor-pointer">
          <span class="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>Back to {{ batch()?.status === 'PAID' ? 'Paid Billings' : 'Active Billings' }}</span>
        </a>
      </div>

      <!-- Error State (Not Found) -->
      <div *ngIf="!batch()" class="max-w-[1100px] mx-auto card p-12 text-center bg-white shadow-sm border border-slate-200 print:hidden">
        <h2 class="text-2xl font-bold text-slate-800 mb-2">Billing Statement Not Found</h2>
        <p class="text-slate-500 mb-6">The requested billing document could not be loaded.</p>
        <a routerLink="/billings" class="btn-primary px-6 py-2">Return to Active Billings</a>
      </div>

      <!-- Document & Action Bar Container -->
      <div *ngIf="batch() as b" class="max-w-[1100px] mx-auto space-y-6 print:space-y-0 print:w-full print:max-w-none">
        
        <!-- Action Bar (Top) (Hidden in Print) -->
        <div class="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
          <div class="flex flex-wrap items-center gap-3">
            <!-- Lifecycle Status Badge -->
            <span class="badge text-xs font-bold px-2.5 py-1 tracking-wider uppercase inline-flex items-center gap-1.5"
              [ngClass]="{
                'bg-blue-100 text-blue-800 border border-blue-200': b.status === 'BILLED' || b.status === 'SUBMITTED',
                'bg-indigo-100 text-indigo-800 border border-indigo-200': b.status === 'RECEIVED',
                'bg-emerald-100 text-emerald-800 border border-emerald-200': b.status === 'PAID',
                'bg-amber-100 text-amber-800 border border-amber-200': b.status === 'SHORT_PAID',
                'badge-neutral': b.status === 'DRAFT'
              }">
              <span class="w-2 h-2 rounded-full"
                [ngClass]="{
                  'bg-blue-500': b.status === 'BILLED' || b.status === 'SUBMITTED',
                  'bg-indigo-500': b.status === 'RECEIVED',
                  'bg-emerald-500': b.status === 'PAID',
                  'bg-amber-500': b.status === 'SHORT_PAID',
                  'bg-slate-400': b.status === 'DRAFT'
                }"></span>
              <span>{{ getStatusLabel(b.status) }}</span>
            </span>

            <span *ngIf="b.isExhibit" class="badge bg-teal-100 text-teal-800 text-xs px-2.5 py-1 font-bold tracking-wider uppercase border border-teal-200">
              EXHIBIT BILLING
            </span>

            <div class="text-sm text-slate-600 font-medium pl-2 border-l border-slate-200">
              Balance Due: <span class="font-mono font-bold" [ngClass]="billingStore.getBalanceDue(b) > 0 ? 'text-rose-600' : 'text-slate-500'">₱{{ billingStore.getBalanceDue(b) | number:'1.2-2' }}</span>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <!-- 1-Click Cargill Excel Download -->
            <button 
              (click)="downloadCargillExcel()" 
              class="btn-secondary text-emerald-700 hover:bg-emerald-50 border-emerald-300 text-xs px-3.5 py-2 font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              title="Download Pixel-Perfect Cargill Excel File">
              <span class="material-symbols-outlined text-[16px] text-emerald-600">table_view</span>
              <span>Download Cargill Excel (.xlsx)</span>
            </button>

            <!-- Mark as Received Button -->
            <button 
              *ngIf="b.status === 'BILLED' || b.status === 'SUBMITTED'"
              (click)="openReceivedModal()" 
              class="btn-secondary text-indigo-700 hover:bg-indigo-50 border-indigo-200 text-xs px-3.5 py-2 font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer">
              <span class="material-symbols-outlined text-[16px]">mark_email_read</span>
              <span>Mark Received</span>
            </button>

            <!-- Record Payment Button -->
            <button 
              (click)="openPaymentModal()" 
              *ngIf="b.status !== 'PAID' && billingStore.getPaymentStatus(b) !== 'PAID'" 
              class="btn-primary text-xs px-4 py-2 font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer">
              <span class="material-symbols-outlined text-[16px]">payments</span>
              <span>Record Payment</span>
            </button>

            <!-- Print Statement Button -->
            <button 
              (click)="printDocument()" 
              class="btn-secondary text-slate-700 text-xs px-3 py-2 font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-[16px]">print</span>
              <span>Print</span>
            </button>
          </div>
        </div>

        <!-- The Professional Document Surface (Matching Official Cargill Layout) -->
        <div class="bg-white rounded-none shadow-xl border border-slate-300 p-8 md:p-12 overflow-hidden relative print:shadow-none print:border-none print:p-0 print:m-0" style="min-height: 21cm;">
          
          <!-- Immutability Stamp / Watermark if Paid -->
          <div *ngIf="b.status === 'PAID'" class="absolute top-12 right-12 pointer-events-none opacity-20 transform rotate-12 print:hidden">
            <div class="border-4 border-emerald-600 text-emerald-600 text-4xl font-bold uppercase tracking-widest px-6 py-3 rounded-xl border-dashed">
              PAID IN FULL
            </div>
          </div>

          <div *ngIf="b.isExhibit" class="absolute top-12 right-48 pointer-events-none opacity-20 transform -rotate-12 print:hidden">
            <div class="border-4 border-teal-600 text-teal-600 text-4xl font-bold uppercase tracking-widest px-6 py-3 rounded-xl border-dashed">
              EXHIBIT
            </div>
          </div>

          <!-- Document Header Section -->
          <div class="border-b-2 border-slate-900 pb-6 mb-6">
            <div class="flex flex-col sm:flex-row justify-between items-start gap-4">
              <div>
                <h1 class="text-xl font-bold text-slate-900 uppercase tracking-tight">PORBIDO TRUCKING &amp; HAULING SERVICE</h1>
                <p class="text-xs text-slate-600">ZONE 1 SAN VICENTE EAST URDANETA CITY</p>
                <div class="mt-4">
                  <div class="text-[10px] font-bold text-slate-500 uppercase tracking-wider">CUSTOMER COMPANY NAME:</div>
                  <div class="text-sm font-bold text-slate-900">{{ b.client || 'Cargill Philippines, Inc - Pulilan Plant' }}</div>
                  <div class="text-xs text-slate-600">{{ b.customerAddress || 'Bo. Dampol 1st, Pulilan, Bulacan' }}</div>
                  <div class="text-xs text-slate-500 font-mono">{{ b.customerTin || 'TIN No: 000-110-659-006' }}</div>
                </div>
              </div>

              <!-- Metadata Block -->
              <div class="bg-slate-50 border border-slate-200 rounded-lg p-4 w-full sm:w-72 space-y-2 text-xs">
                <div class="flex justify-between items-center border-b border-slate-200 pb-1.5">
                  <span class="font-bold text-slate-500 uppercase tracking-wider text-[10px]">BILLING DATE:</span>
                  <span class="font-mono font-bold text-slate-900">{{ b.creationDate | date:'mediumDate' }}</span>
                </div>
                <div class="flex justify-between items-center border-b border-slate-200 pb-1.5">
                  <span class="font-bold text-slate-500 uppercase tracking-wider text-[10px]">SA/ BILLING SUMMARY NO:</span>
                  <span class="font-mono font-bold text-brand-700 text-sm">{{ b.billingNumber }}</span>
                </div>
                <div class="flex justify-between items-center">
                  <span class="font-bold text-slate-500 uppercase tracking-wider text-[10px]">TERMS OF PAYMENT:</span>
                  <span class="font-semibold text-slate-900">{{ b.terms || '30 days' }}</span>
                </div>
              </div>
            </div>

            <div class="mt-6 flex items-center justify-between">
              <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider">BILLING SUMMARY STATEMENT</h2>
              <span class="text-xs text-slate-500 font-medium">Enclosing {{ batchTrips().length }} verified deliveries</span>
            </div>
          </div>

          <!-- Itemized Trip Table (Matching Cargill Excel Column Order) -->
          <div class="mb-8 overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse border border-slate-300">
              <thead>
                <tr class="bg-slate-100 text-slate-800 border-b border-slate-300 text-[10px] font-bold uppercase tracking-wider">
                  <th class="p-2 border border-slate-300">Shipment Date</th>
                  <th class="p-2 border border-slate-300">Reference No. (TLO)</th>
                  <th class="p-2 border border-slate-300">Plate No.</th>
                  <th class="p-2 border border-slate-300">Type</th>
                  <th class="p-2 border border-slate-300">Commodity</th>
                  <th class="p-2 border border-slate-300">Ship From ➔ Ship To</th>
                  <th class="p-2 border border-slate-300 text-right">Rate (₱)</th>
                  <th class="p-2 border border-slate-300 text-right">Weight (T)</th>
                  <th class="p-2 border border-slate-300 text-right">Bags</th>
                  <th class="p-2 border border-slate-300 text-right">Freight (₱)</th>
                  <th class="p-2 border border-slate-300 text-right">Re-route (₱)</th>
                  <th class="p-2 border border-slate-300 text-right">Payable (₱)</th>
                </tr>
              </thead>
              <tbody class="text-slate-800">
                <tr *ngFor="let trip of batchTrips()" class="border-b border-slate-200 hover:bg-slate-50/50">
                  <td class="p-2 border border-slate-200 text-slate-600">{{ (trip.dispatchedDate || trip.dispatchedAt) | date:'shortDate' }}</td>
                  <td class="p-2 border border-slate-200 font-mono font-bold text-brand-700">{{ trip.tloNumber }}</td>
                  <td class="p-2 border border-slate-200 font-semibold">{{ trip.plateNumber }}</td>
                  <td class="p-2 border border-slate-200 text-slate-600">10W</td>
                  <td class="p-2 border border-slate-200 text-slate-700">{{ trip.commodity || 'RM' }}</td>
                  <td class="p-2 border border-slate-200 text-slate-700 truncate max-w-[180px]">
                    {{ getOrigin(trip) }} ➔ {{ getDestination(trip) }}
                  </td>
                  <td class="p-2 border border-slate-200 text-right font-mono text-slate-600 tabular-nums">
                    {{ trip.rateType === 'FLAT_RATE' ? 'FLAT' : (trip.baseRate | number:'1.2-2') }}
                  </td>
                  <td class="p-2 border border-slate-200 text-right font-mono tabular-nums">{{ getTonnage(trip) | number:'1.2-2' }}</td>
                  <td class="p-2 border border-slate-200 text-right font-mono tabular-nums">{{ (trip.bagCount ?? trip.cargo?.bagCount ?? 0) | number:'1.0-0' }}</td>
                  <td class="p-2 border border-slate-200 text-right font-mono tabular-nums">₱{{ getFreightCharge(trip) | number:'1.2-2' }}</td>
                  <td class="p-2 border border-slate-200 text-right font-mono tabular-nums" [ngClass]="getRerouteFee(trip) > 0 ? 'text-amber-700 font-semibold' : 'text-slate-400'">
                    {{ getRerouteFee(trip) > 0 ? ('₱' + (getRerouteFee(trip) | number:'1.2-2')) : '—' }}
                  </td>
                  <td class="p-2 border border-slate-200 text-right font-mono font-bold text-slate-900 tabular-nums">
                    ₱{{ getPayableAmount(trip) | number:'1.2-2' }}
                  </td>
                </tr>
                <tr *ngIf="batchTrips().length === 0">
                  <td colspan="12" class="p-6 text-center text-slate-400">No trips linked to this billing batch.</td>
                </tr>
              </tbody>
              <!-- Table Footers / Totals -->
              <tfoot class="bg-slate-100 font-bold border-t-2 border-slate-400 text-slate-900">
                <tr>
                  <td colspan="7" class="p-2 border border-slate-300 uppercase tracking-wider text-[10px]">TOTALS ({{ batchTrips().length }} TRIPS)</td>
                  <td class="p-2 border border-slate-300 text-right font-mono tabular-nums">{{ b.totalWeight | number:'1.2-2' }}</td>
                  <td class="p-2 border border-slate-300 text-right font-mono tabular-nums">{{ (b.totalBags || 0) | number:'1.0-0' }}</td>
                  <td class="p-2 border border-slate-300 text-right font-mono tabular-nums">₱{{ b.grossFreight | number:'1.2-2' }}</td>
                  <td class="p-2 border border-slate-300 text-right font-mono tabular-nums">₱{{ (b.totalReroute || 0) | number:'1.2-2' }}</td>
                  <td class="p-2 border border-slate-300 text-right font-mono tabular-nums text-emerald-800 text-sm">
                    ₱{{ (b.totalPayable ?? b.grossFreight) | number:'1.2-2' }}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Financial Settlement Breakdown & Signatures Section -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-slate-200">
            <!-- Left: Signatures matching Cargill Format -->
            <div class="space-y-10 pt-4">
              <div>
                <div class="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-6">SUBMITTED BY (TRUCKER):</div>
                <div class="border-b border-slate-800 w-64 pb-1">
                  <span class="text-xs font-bold text-slate-900 uppercase">JOEMAR PORBIDO / AUTHORIZED REPRESENTATIVE</span>
                </div>
                <span class="text-[10px] text-slate-400 block mt-1">PORBIDO TRUCKING &amp; HAULING SERVICE</span>
              </div>

              <div>
                <div class="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-6">REVIEWED BY (CTL):</div>
                <div class="border-b border-slate-800 w-64 pb-1">
                  <span class="text-xs text-slate-400 italic">Cargill Logistics Representative</span>
                </div>
                <span class="text-[10px] text-slate-400 block mt-1">Cargill Philippines, Inc - Pulilan Plant</span>
              </div>
            </div>

            <!-- Right: Statement Financial Summary -->
            <div class="bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-3">
              <div class="flex justify-between text-xs text-slate-600">
                <span>Total Deliveries (Trips)</span>
                <span class="font-bold text-slate-900 font-mono">{{ batchTrips().length }}</span>
              </div>
              <div class="flex justify-between text-xs text-slate-600">
                <span>Total Cargo Weight</span>
                <span class="font-mono font-bold text-slate-900">{{ b.totalWeight | number:'1.2-2' }} T</span>
              </div>
              <div class="flex justify-between text-xs text-slate-600 border-b border-slate-200 pb-2">
                <span>Gross Freight Charges</span>
                <span class="font-mono font-bold text-slate-900">₱{{ b.grossFreight | number:'1.2-2' }}</span>
              </div>
              <div *ngIf="b.totalReroute && b.totalReroute > 0" class="flex justify-between text-xs text-slate-600">
                <span>Other Charges (Re-route Fees)</span>
                <span class="font-mono font-bold text-amber-700">₱{{ b.totalReroute | number:'1.2-2' }}</span>
              </div>

              <div class="flex justify-between py-3 border-t-2 border-slate-800 bg-white -mx-2 px-3 rounded-lg shadow-sm">
                <span class="text-sm font-bold text-slate-900 uppercase tracking-tight">Total Payable Amount</span>
                <span class="text-base font-bold font-mono text-emerald-800 tabular-nums">
                  ₱{{ (b.totalPayable ?? b.grossFreight) | number:'1.2-2' }}
                </span>
              </div>

              <div class="flex justify-between text-xs text-slate-600 pt-2 border-t border-slate-200">
                <span class="font-bold uppercase tracking-wider text-[10px]">Total Amount Paid</span>
                <span class="font-mono font-bold text-emerald-600">₱{{ billingStore.getAmountPaid(b.id) | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs pt-1">
                <span class="font-bold uppercase tracking-wider text-[10px] text-rose-700">Balance Due</span>
                <span class="font-mono font-bold tabular-nums text-sm" [ngClass]="billingStore.getBalanceDue(b) > 0 ? 'text-rose-600' : 'text-slate-400'">
                  ₱{{ billingStore.getBalanceDue(b) | number:'1.2-2' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Payment History (If payments recorded) -->
          <div class="mt-12 pt-6 border-t border-slate-200 print:hidden" *ngIf="batchPayments().length > 0">
            <h3 class="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3">Settlement &amp; Payment History</h3>
            <table class="w-full text-xs text-left border border-slate-200">
              <thead>
                <tr class="bg-slate-100 text-slate-700 uppercase tracking-wider text-[10px]">
                  <th class="p-2 border border-slate-200">Payment Date</th>
                  <th class="p-2 border border-slate-200">Method</th>
                  <th class="p-2 border border-slate-200">Reference / Check #</th>
                  <th class="p-2 border border-slate-200 text-right">Amount (₱)</th>
                  <th class="p-2 border border-slate-200 text-center">Status</th>
                </tr>
              </thead>
              <tbody class="text-slate-700">
                <tr *ngFor="let p of batchPayments()" class="border-b border-slate-100">
                  <td class="p-2 border border-slate-200">{{ p.paymentDate | date:'mediumDate' }}</td>
                  <td class="p-2 border border-slate-200 font-medium">{{ p.paymentMethod }}</td>
                  <td class="p-2 border border-slate-200 font-mono text-[11px]">{{ p.referenceCode || p.receiptImageUrl }}</td>
                  <td class="p-2 border border-slate-200 text-right font-mono font-bold text-emerald-600">₱{{ p.amountReceived | number:'1.2-2' }}</td>
                  <td class="p-2 border border-slate-200 text-center">
                    <span class="badge badge-success text-[9px] py-0.5">{{ p.status }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="mt-12 pt-6 border-t border-slate-200 text-center text-xs text-slate-400 font-medium">
            Generated by Porbido Trucking TMS • Official Statement
          </div>
        </div>
      </div>
    </div>

    <!-- MARK AS RECEIVED MODAL -->
    <div *ngIf="isReceivedModalOpen()" appModalTeleport class="fixed inset-0 z-50 overflow-y-auto print:hidden" role="dialog" aria-modal="true">
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" (click)="closeReceivedModal()"></div>
      <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
        <div (click)="$event.stopPropagation()" class="relative transform bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden my-auto text-left animate-scale-in">
          <div class="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-indigo-50/50">
            <h2 class="text-base font-bold text-indigo-950 uppercase tracking-wide">Client Acknowledgment</h2>
            <button (click)="closeReceivedModal()" class="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
          </div>
          
          <div class="p-6 space-y-4" *ngIf="batch() as b">
            <p class="text-xs text-slate-600">
              Confirm that Cargill has received and acknowledged receipt of Statement 
              <strong class="text-indigo-700 font-mono">#{{ b.billingNumber }}</strong>.
            </p>

            <div>
              <label class="form-label">Client Receipt Date <span class="text-rose-500">*</span></label>
              <input type="date" [(ngModel)]="clientReceivedDate" class="form-input w-full text-xs font-semibold" />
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
    <div *ngIf="isPaymentModalOpen()" appModalTeleport class="fixed inset-0 z-50 overflow-y-auto print:hidden" role="dialog" aria-modal="true">
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" (click)="closePaymentModal()"></div>
      <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
        <div (click)="$event.stopPropagation()" class="relative transform bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden my-auto text-left animate-scale-in">
          <div class="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <h2 class="text-lg font-bold text-slate-900 uppercase tracking-wide">Record Payment Settlement</h2>
            <button (click)="closePaymentModal()" class="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
          </div>
          
          <div class="p-6 space-y-6" *ngIf="batch() as activePaymentBatch">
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
              <h3 class="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Payment Details</h3>
              
              <div class="grid grid-cols-2 gap-4">
                <div>
                  <label class="form-label">Amount Received (₱) <span class="text-rose-500">*</span></label>
                  <input type="number" [(ngModel)]="paymentForm.amountReceived" class="form-input w-full font-mono text-base font-bold text-emerald-700" placeholder="0.00" min="0.01" step="0.01" />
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
          </div>

          <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
            <button (click)="closePaymentModal()" class="btn-secondary px-5 py-2 text-xs font-bold cursor-pointer">Cancel</button>
            <button (click)="confirmPayment()" class="btn-primary px-6 py-2 text-xs shadow-brand font-bold cursor-pointer" [disabled]="!isPaymentFormValid()">
              Confirm Settlement
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class PrintedBillingDetailComponent implements OnInit, AfterViewInit {
  billingStore = inject(BillingStore);
  dispatchStore = inject(DispatchStore);
  tmsService = inject(TmsService);
  route = inject(ActivatedRoute);

  batchId = signal<string | null>(null);

  // Modal States
  isReceivedModalOpen = signal(false);
  clientReceivedDate = '';

  isPaymentModalOpen = signal(false);
  paymentForm: Partial<PaymentRecord> = {};

  // Computed data from domain stores
  batch = computed(() => {
    const id = this.batchId();
    if (!id) return null;
    return this.billingStore.getBatchById(id) || null;
  });

  batchTrips = computed(() => {
    const currentBatch = this.batch();
    if (!currentBatch) return [];
    
    return this.dispatchStore.trips().filter(t => 
      (currentBatch.tripIds || []).includes(t.id) || t.billingBatchId === currentBatch.id
    );
  });

  batchPayments = computed(() => {
    const currentBatch = this.batch();
    if (!currentBatch) return [];
    return this.billingStore.payments().filter(p => p.billingBatchId === currentBatch.id && p.status === 'CONFIRMED');
  });

  private destroyRef = inject(DestroyRef);

  ngOnInit() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.batchId.set(params.get('id'));
    });
  }

  ngAfterViewInit() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (params.get('print') === 'true') {
        setTimeout(() => this.printDocument(), 500);
      }
    });
  }

  printDocument() {
    window.print();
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

  // Trip Data Helpers
  getOrigin(trip: any): string {
    return trip.route?.origin || trip.origin || trip.originFrom || 'Subic Port';
  }

  getDestination(trip: any): string {
    return trip.route?.destination || trip.destination || trip.destinationTo || 'Pulilan, Bulacan';
  }

  getTonnage(trip: any): number {
    return Number(trip.cargo?.tonnage || trip.weightTons || trip.tonnage || 0) || 0;
  }

  getFreightCharge(trip: any): number {
    return Number(trip.pricing?.grossFreight || trip.totalFreightCharge || trip.freightRevenue || 0) || 0;
  }

  getRerouteFee(trip: any): number {
    if (trip.rerouteFeeApplied === true) return 3600;
    return Number(trip.pricing?.rerouteFee || trip.rerouteFee || 0) || 0;
  }

  getPayableAmount(trip: any): number {
    const freight = this.getFreightCharge(trip);
    const reroute = this.getRerouteFee(trip);
    const extra = Number(trip.extraFees || trip.pricing?.extraFees || 0) || 0;
    return freight + reroute + extra;
  }

  // 1-Click Cargill Excel Download
  async downloadCargillExcel() {
    const b = this.batch();
    if (!b) return;
    await CargillBillingExcelBuilder.buildAndDownload(b, this.batchTrips() as any);
  }

  // Mark Received Modal
  openReceivedModal() {
    this.clientReceivedDate = new Date().toISOString().split('T')[0];
    this.isReceivedModalOpen.set(true);
  }

  closeReceivedModal() {
    this.isReceivedModalOpen.set(false);
    this.clientReceivedDate = '';
  }

  async confirmMarkReceived() {
    const b = this.batch();
    if (!b) return;
    await this.billingStore.markAsReceived(b.id, this.clientReceivedDate);
    this.closeReceivedModal();
  }

  // Payment Modal Logic
  openPaymentModal() {
    const b = this.batch();
    if (!b) return;

    const balanceDue = this.billingStore.getBalanceDue(b);
    this.paymentForm = {
      billingBatchId: b.id,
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
    const b = this.batch();
    if (!this.isPaymentFormValid() || !b) return;

    await this.billingStore.markAsPaid(b.id, {
      amountReceived: Number(this.paymentForm.amountReceived),
      paymentDate: this.paymentForm.paymentDate,
      paymentMethod: this.paymentForm.paymentMethod,
      referenceCode: this.paymentForm.referenceCode
    });
    
    this.closePaymentModal();
  }
}
