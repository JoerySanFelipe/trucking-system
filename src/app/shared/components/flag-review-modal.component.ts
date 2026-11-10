import { Component, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Trip } from '../../core/models/trip.models';
import { AuthStore } from '../../core/application/stores/auth.store';
import { DispatchStore } from '../../core/application/stores/dispatch.store';
import { ModalTeleportDirective } from '../directives/modal-teleport.directive';

export const REVIEW_CATEGORIES = [
  'Scale Weight / Tonnage Mismatch',
  'Missing / Incomplete Receipts',
  'Cash on Hand Discrepancy',
  'Freight Rate / Billing Error',
  'POD / Delivery Documentation Issue',
  'Driver / Helper Bale Discrepancy'
] as const;

@Component({
  selector: 'app-flag-review-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalTeleportDirective],
  template: `
    <div *ngIf="isOpen()" appModalTeleport class="fixed inset-0 z-[120] overflow-y-auto" role="dialog" aria-modal="true">
      <div class="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity" (click)="close()"></div>
      
      <div class="flex min-h-full items-center justify-center p-4 text-center sm:p-6">
        <div (click)="$event.stopPropagation()" class="relative transform card max-w-lg w-full overflow-hidden shadow-2xl my-auto text-left animate-scale-in">
          
          <!-- Header -->
          <div class="p-5 border-b border-rose-100 flex items-center justify-between bg-rose-50/70">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center shadow-2xs bg-rose-100 text-rose-600">
                <span class="material-symbols-outlined text-[20px]">rate_review</span>
              </div>
              <div>
                <h3 class="font-bold text-sm text-slate-900">Flag Trip For Review</h3>
                <p class="text-[11px] text-slate-500">Alert dispatch and finance teams of a record discrepancy</p>
              </div>
            </div>
            <button (click)="close()" class="text-slate-400 hover:text-slate-600 font-bold text-base p-1 cursor-pointer">✕</button>
          </div>

          <!-- Body -->
          <div class="p-6 space-y-4">
            
            <!-- Trip Context Box -->
            <div *ngIf="trip()" class="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="text-slate-500 font-medium">TLO #:</span>
                <span class="font-mono font-bold text-slate-800">#{{ trip()?.tloNumber || trip()?.tripNumber || '---' }}</span>
              </div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-slate-500 font-medium">Route:</span>
                <span class="font-semibold text-slate-800 truncate max-w-[280px]">
                  {{ trip()?.route?.origin || trip()?.origin || '---' }} ➔ {{ trip()?.route?.destination || trip()?.destination || '---' }}
                </span>
              </div>
              <div class="flex items-center justify-between text-xs">
                <span class="text-slate-500 font-medium">Truck &amp; Driver:</span>
                <span class="font-semibold text-slate-800">
                  {{ trip()?.truck?.plateNumber || trip()?.plateNumber || '---' }} ({{ trip()?.truck?.driver?.name || trip()?.driverName || '---' }})
                </span>
              </div>
            </div>

            <!-- Discrepancy Category Checklist -->
            <div>
              <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Discrepancy Category Tags
              </label>
              <div class="grid grid-cols-2 gap-2">
                <label *ngFor="let cat of categoriesList"
                       [class.bg-rose-50]="selectedCategories.includes(cat)"
                       [class.border-rose-300]="selectedCategories.includes(cat)"
                       [class.text-rose-900]="selectedCategories.includes(cat)"
                       class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer transition-all select-none">
                  <input
                    type="checkbox"
                    [checked]="selectedCategories.includes(cat)"
                    (change)="toggleCategory(cat)"
                    class="w-3.5 h-3.5 rounded text-rose-600 focus:ring-rose-500 border-slate-300 cursor-pointer"
                  />
                  <span class="text-[11px] font-medium leading-tight">{{ cat }}</span>
                </label>
              </div>
            </div>

            <!-- Mandatory Reason Box -->
            <div class="space-y-1.5">
              <label class="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Reason for Review / Items to Check <span class="text-rose-500">*</span>
              </label>
              <textarea
                [(ngModel)]="reviewReason"
                rows="3"
                placeholder="Explain the discrepancy and what needs verification (e.g. scale weight discrepancy with Cargill ticket, missing diesel receipt, incorrect base rate)..."
                class="form-input w-full text-xs placeholder:text-slate-400 leading-relaxed"></textarea>

              <div *ngIf="errorMessage()" class="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[16px]">error</span>
                <span>{{ errorMessage() }}</span>
              </div>

              <div class="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                <span>Flagged by: <strong class="text-slate-600">{{ authStore.currentUser()?.name || 'Staff User' }}</strong></span>
                <span class="text-rose-500 font-semibold">Strictly Required</span>
              </div>
            </div>

          </div>

          <!-- Footer Actions -->
          <div class="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button (click)="close()" type="button" class="btn-secondary text-xs px-4 py-2 cursor-pointer">
              Cancel
            </button>
            <button
              (click)="submit()"
              type="button"
              [disabled]="isSaving() || !reviewReason.trim()"
              class="btn-primary text-xs px-5 py-2 cursor-pointer bg-rose-600 hover:bg-rose-700 border-rose-600 disabled:opacity-50 text-white font-semibold rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs">
              <span *ngIf="isSaving()" class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              <span *ngIf="!isSaving()" class="material-symbols-outlined text-[16px]">flag</span>
              <span>{{ isSaving() ? 'Flagging...' : 'Flag For Review' }}</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  `
})
export class FlagReviewModalComponent {
  authStore = inject(AuthStore);
  private dispatchStore = inject(DispatchStore);

  trip = input<any>(null);
  isOpen = input<boolean>(false);

  closed = output<void>();
  flagged = output<{ tripId: string; reason: string; categories: string[] }>();

  readonly categoriesList = REVIEW_CATEGORIES;
  selectedCategories: string[] = [];
  reviewReason: string = '';
  errorMessage = signal<string>('');
  isSaving = signal<boolean>(false);

  toggleCategory(category: string) {
    if (this.selectedCategories.includes(category)) {
      this.selectedCategories = this.selectedCategories.filter(c => c !== category);
    } else {
      this.selectedCategories.push(category);
    }
  }

  close() {
    this.reviewReason = '';
    this.selectedCategories = [];
    this.errorMessage.set('');
    this.closed.emit();
  }

  async submit() {
    const targetTrip = this.trip();
    if (!targetTrip) return;

    const trimmedReason = this.reviewReason.trim();
    if (!trimmedReason) {
      this.errorMessage.set('Please provide a specific reason or instructions for review.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set('');

    try {
      const user = this.authStore.currentUser();
      await this.dispatchStore.flagTripForReview(targetTrip.id, {
        reason: trimmedReason,
        categories: [...this.selectedCategories],
        flaggedBy: user?.name || 'Staff User'
      });

      this.flagged.emit({
        tripId: targetTrip.id,
        reason: trimmedReason,
        categories: [...this.selectedCategories]
      });

      this.close();
    } catch {
      this.errorMessage.set('Failed to flag trip. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }
}
