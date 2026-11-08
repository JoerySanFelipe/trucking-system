import { Component, OnInit, inject, signal, computed, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthStore } from '../../core/application/stores/auth.store';

@Component({
  selector: 'app-reset-pin',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 antialiased select-none">
      
      <!-- Container Box -->
      <div class="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8 flex flex-col items-center">
        
        <!-- Brand Header -->
        <div class="flex items-center gap-3 mb-6">
          <div class="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-md"
               style="background: linear-gradient(135deg, #1E3A5F 0%, #2563EB 100%);">
            P
          </div>
          <div>
            <h1 class="text-xl font-bold text-slate-900 tracking-tight leading-tight">PORBIDO TMS</h1>
            <p class="text-xs text-slate-500 font-medium">Security & PIN Management</p>
          </div>
        </div>

        <!-- Token Invalid State -->
        <div *ngIf="isTokenInvalid()" class="w-full text-center py-6 animate-fade-in">
          <div class="w-14 h-14 mx-auto rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-500 mb-4">
            <span class="material-symbols-outlined text-3xl">link_off</span>
          </div>
          <h2 class="text-lg font-bold text-slate-800 mb-2">Invalid or Expired Reset Link</h2>
          <p class="text-xs text-slate-500 mb-6 px-4">
            {{ tokenError() || 'This PIN reset link is either invalid, already used, or has expired after 15 minutes.' }}
          </p>
          <button
            (click)="goToLogin()"
            class="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-all shadow-sm">
            Back to Sign In
          </button>
        </div>

        <!-- Success State -->
        <div *ngIf="isSuccess()" class="w-full text-center py-6 animate-fade-in">
          <div class="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-4">
            <span class="material-symbols-outlined text-3xl">check_circle</span>
          </div>
          <h2 class="text-lg font-bold text-slate-800 mb-2">PIN Reset Successfully</h2>
          <p class="text-xs text-slate-500 mb-6">
            Your new 4-digit security PIN is now active and your account lockout has been cleared.
          </p>
          <button
            (click)="goToLogin()"
            class="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-all shadow-sm">
            Proceed to Sign In
          </button>
        </div>

        <!-- Reset Form Active -->
        <div *ngIf="!isTokenInvalid() && !isSuccess()" class="w-full flex flex-col items-center">
          
          <!-- Instructions -->
          <div class="text-center mb-6">
            <h2 class="text-base font-bold text-slate-900">
              {{ currentStep() === 'new' ? 'Enter New 4-Digit PIN' : 'Confirm New 4-Digit PIN' }}
            </h2>
            <p class="text-xs text-slate-500 mt-1">
              {{ currentStep() === 'new' ? 'Choose a memorable 4-digit numeric code' : 'Re-enter the code to confirm' }}
            </p>
          </div>

          <!-- Step Indicator -->
          <div class="flex items-center gap-2 mb-6">
            <button
              (click)="setStep('new')"
              [class.bg-brand-600]="currentStep() === 'new'"
              [class.text-white]="currentStep() === 'new'"
              [class.bg-slate-100]="currentStep() !== 'new'"
              [class.text-slate-600]="currentStep() !== 'new'"
              class="px-3 py-1 rounded-full text-xs font-semibold transition-all">
              1. New PIN
            </button>
            <span class="text-slate-300">→</span>
            <button
              (click)="newPin().length === 4 ? setStep('confirm') : null"
              [disabled]="newPin().length < 4"
              [class.bg-brand-600]="currentStep() === 'confirm'"
              [class.text-white]="currentStep() === 'confirm'"
              [class.bg-slate-100]="currentStep() !== 'confirm'"
              [class.text-slate-600]="currentStep() !== 'confirm'"
              class="px-3 py-1 rounded-full text-xs font-semibold transition-all disabled:opacity-40">
              2. Confirm
            </button>
          </div>

          <!-- 4-Digit PIN Dot Display -->
          <div class="flex items-center justify-center gap-4 mb-6">
            <div
              *ngFor="let dot of [0, 1, 2, 3]; let i = index"
              [class.border-brand-600]="activePinLength() > i"
              [class.bg-brand-600]="activePinLength() > i"
              [class.scale-110]="activePinLength() === i"
              class="w-4 h-4 rounded-full border-2 border-slate-300 transition-all duration-150">
            </div>
          </div>

          <!-- Error Message Banner -->
          <div *ngIf="errorMessage()" class="w-full mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <span class="material-symbols-outlined text-[18px]">error</span>
            <span>{{ errorMessage() }}</span>
          </div>

          <!-- Interactive Numeric Keypad -->
          <div class="grid grid-cols-3 gap-3 w-64 mb-6">
            <button
              *ngFor="let digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]"
              (click)="appendDigit(digit.toString())"
              [disabled]="isSubmitting()"
              class="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-lg font-bold text-slate-800 transition-all active:scale-95 flex items-center justify-center disabled:opacity-50">
              {{ digit }}
            </button>

            <!-- Clear Action -->
            <button
              (click)="clearActivePin()"
              [disabled]="isSubmitting()"
              class="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-xs font-semibold text-slate-600 transition-all active:scale-95 flex items-center justify-center disabled:opacity-50">
              Clear
            </button>

            <!-- Zero -->
            <button
              (click)="appendDigit('0')"
              [disabled]="isSubmitting()"
              class="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-lg font-bold text-slate-800 transition-all active:scale-95 flex items-center justify-center disabled:opacity-50">
              0
            </button>

            <!-- Backspace -->
            <button
              (click)="deleteDigit()"
              [disabled]="isSubmitting()"
              class="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-slate-600 transition-all active:scale-95 flex items-center justify-center disabled:opacity-50">
              <span class="material-symbols-outlined text-[20px]">backspace</span>
            </button>
          </div>

          <!-- Cancel / Back -->
          <button
            (click)="goToLogin()"
            class="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors">
            Cancel & Return to Sign In
          </button>

        </div>

      </div>

      <!-- Footer Info -->
      <p class="text-[11px] text-slate-400 mt-6 text-center">
        Porbido Trucking TMS • Security Standard V2
      </p>

    </div>
  `
})
export class ResetPinComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authStore = inject(AuthStore);

  token = signal<string>('');
  userId = signal<string>('');

  isTokenInvalid = signal<boolean>(false);
  tokenError = signal<string>('');
  isSuccess = signal<boolean>(false);
  isSubmitting = signal<boolean>(false);

  currentStep = signal<'new' | 'confirm'>('new');
  newPin = signal<string>('');
  confirmPin = signal<string>('');
  errorMessage = signal<string>('');

  activePinLength = computed(() => {
    return this.currentStep() === 'new' ? this.newPin().length : this.confirmPin().length;
  });

  ngOnInit() {
    this.route.queryParams.subscribe(async params => {
      const token = params['token'];
      const userId = params['userId'];

      if (!token || !userId) {
        this.isTokenInvalid.set(true);
        this.tokenError.set('No reset token or user ID was provided in the URL.');
        return;
      }

      this.token.set(token);
      this.userId.set(userId);

      // Verify token immediately
      const validation = await this.authStore.verifyResetToken(token, userId);
      if (!validation.valid) {
        this.isTokenInvalid.set(true);
        this.tokenError.set(validation.error || 'Reset token is invalid or expired.');
      }
    });
  }

  setStep(step: 'new' | 'confirm') {
    this.errorMessage.set('');
    this.currentStep.set(step);
  }

  appendDigit(digit: string) {
    this.errorMessage.set('');

    if (this.currentStep() === 'new') {
      if (this.newPin().length < 4) {
        const updated = this.newPin() + digit;
        this.newPin.set(updated);
        if (updated.length === 4) {
          // Auto advance to confirm step
          setTimeout(() => {
            this.currentStep.set('confirm');
          }, 200);
        }
      }
    } else {
      if (this.confirmPin().length < 4) {
        const updated = this.confirmPin() + digit;
        this.confirmPin.set(updated);
        if (updated.length === 4) {
          // Validate and submit
          this.validateAndSubmit(this.newPin(), updated);
        }
      }
    }
  }

  deleteDigit() {
    this.errorMessage.set('');
    if (this.currentStep() === 'new') {
      if (this.newPin().length > 0) {
        this.newPin.set(this.newPin().slice(0, -1));
      }
    } else {
      if (this.confirmPin().length > 0) {
        this.confirmPin.set(this.confirmPin().slice(0, -1));
      } else {
        // Back to new step
        this.currentStep.set('new');
      }
    }
  }

  clearActivePin() {
    this.errorMessage.set('');
    if (this.currentStep() === 'new') {
      this.newPin.set('');
    } else {
      this.confirmPin.set('');
    }
  }

  private async validateAndSubmit(newPin: string, confirmPin: string) {
    if (newPin !== confirmPin) {
      this.errorMessage.set('PINs do not match. Please re-enter.');
      this.confirmPin.set('');
      return;
    }

    this.isSubmitting.set(true);
    try {
      const result = await this.authStore.resetPinWithToken(this.token(), this.userId(), newPin);
      if (result.success) {
        this.isSuccess.set(true);
      } else {
        this.errorMessage.set(result.message || 'Failed to reset PIN. Token may have expired.');
      }
    } catch {
      this.errorMessage.set('An unexpected error occurred while resetting PIN.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  goToLogin() {
    this.router.navigate(['/login']);
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardEvent(event: KeyboardEvent) {
    if (this.isTokenInvalid() || this.isSuccess() || this.isSubmitting()) return;

    if (event.key >= '0' && event.key <= '9') {
      this.appendDigit(event.key);
    } else if (event.key === 'Backspace') {
      this.deleteDigit();
    } else if (event.key === 'Escape') {
      this.clearActivePin();
    }
  }
}
