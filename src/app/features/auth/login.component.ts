import { Component, inject, signal, computed, HostListener, OnInit, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { AuthStore } from '../../core/application/stores/auth.store';
import { UserAccount } from '../../core/models/user.models';
import { ModalTeleportDirective } from '../../shared/directives/modal-teleport.directive';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalTeleportDirective],
  template: `
    <div class="min-h-[90vh] flex flex-col items-center justify-center px-4 py-8 animate-fade-in">
      
      <!-- TMS Brand Header -->
      <div class="text-center mb-6">
        <div class="w-14 h-14 rounded-2xl bg-gradient-to-tr from-slate-900 via-blue-900 to-brand-600 flex items-center justify-center text-white font-bold text-2xl mx-auto shadow-brand mb-3">
          P
        </div>
        <h1 class="text-2xl font-bold text-slate-900 tracking-tight">Porbido Trucking TMS</h1>
        <p class="text-xs text-slate-500 font-medium mt-1">Cargill Philippines Hauling Control Center</p>
      </div>

      <!-- Main Login Card -->
      <div class="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6">

        <!-- ── 1. USER PROFILE SELECTOR ────────────────────────────────────── -->
        <div>
          <label class="block text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono mb-2 text-center">
            Select Active Account
          </label>
          <div class="grid grid-cols-3 gap-2">
            <button
              *ngFor="let u of authStore.users()"
              type="button"
              (click)="selectUser(u)"
              [ngClass]="selectedUser()?.id === u.id ? 'border-brand-600 bg-blue-50/70 ring-2 ring-brand-500/30' : 'border-slate-200 bg-white hover:bg-slate-50'"
              [class.opacity-50]="u.isActive === false"
              class="flex flex-col items-center p-3 rounded-2xl border text-center transition-all cursor-pointer group relative">
              
              <!-- Inactive Badge Indicator on Card -->
              <span *ngIf="u.isActive === false"
                    class="absolute top-1.5 right-1.5 text-[8px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-600 border border-slate-300">
                OFF
              </span>

              <div class="w-10 h-10 rounded-xl bg-gradient-to-tr flex items-center justify-center text-white font-bold text-xs shadow-2xs mb-1.5"
                   [ngClass]="u.avatarColor || 'from-slate-700 to-slate-900'">
                {{ getInitials(u.name) }}
              </div>
              <span class="text-xs font-bold text-slate-900 truncate w-full group-hover:text-brand-600 transition-colors">
                {{ u.name.split(' ')[0] }}
              </span>
              <span class="text-[9px] font-medium text-slate-500 truncate w-full">
                {{ u.roleLabel }}
              </span>
            </button>
          </div>
        </div>

        <!-- ── 2. ACTIVE USER BADGE & INSTRUCTION ──────────────────────────── -->
        <div *ngIf="selectedUser()" class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-gradient-to-tr flex items-center justify-center text-white font-bold text-xs shrink-0"
                 [ngClass]="selectedUser()?.avatarColor || 'from-slate-700 to-slate-900'">
              {{ getInitials(selectedUser()!.name) }}
            </div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-slate-900 truncate">{{ selectedUser()!.name }}</div>
              <div class="text-[10px] text-brand-600 font-semibold">{{ selectedUser()!.roleLabel }}</div>
            </div>
          </div>
          <span *ngIf="selectedUser()?.isActive !== false"
                class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            ACTIVE
          </span>
          <span *ngIf="selectedUser()?.isActive === false"
                class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
            DEACTIVATED
          </span>
        </div>

        <!-- Inactive Account Deactivation Notice Banner -->
        <div *ngIf="selectedUser()?.isActive === false"
             class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-1.5 animate-fade-in">
          <div class="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <span class="material-symbols-outlined text-[22px]">person_off</span>
          </div>
          <h4 class="text-xs font-bold text-rose-900">Account Deactivated</h4>
          <p class="text-[11px] text-rose-700 leading-snug">
            This account is marked as inactive. Sign-in is disabled. Please contact the System Owner to reactivate access.
          </p>
        </div>

        <!-- ── 3. 4-DIGIT PIN DISPLAY (DOTS) ───────────────────────────────── -->
        <div class="text-center space-y-2">
          <span class="text-xs font-semibold text-slate-600">
            {{ selectedUser()?.isActive === false ? 'Sign-In Disabled' : 'Enter 4-Digit Security PIN' }}
          </span>
          
          <!-- Visual PIN Dots -->
          <div class="flex items-center justify-center gap-3.5 py-1">
            <div *ngFor="let i of [0, 1, 2, 3]"
                 [ngClass]="pin().length > i ? 'bg-brand-600 border-brand-600 scale-110 shadow-sm' : 'bg-slate-100 border-slate-300'"
                 class="w-4 h-4 rounded-full border-2 transition-all duration-200">
            </div>
          </div>

          <!-- Status / Error / Remaining Attempts message -->
          <div class="min-h-[22px] flex items-center justify-center">
            <p *ngIf="selectedUser()?.isActive === false" class="text-xs font-bold text-rose-600">
              Account is deactivated
            </p>
            <p *ngIf="selectedUser()?.isActive !== false && authStore.isLockedOut()" class="text-xs font-bold text-rose-600 flex items-center gap-1 animate-shake">
              <span class="material-symbols-outlined text-[16px]">lock_clock</span>
              <span>Locked out! Try again in {{ authStore.lockoutSecondsRemaining() }}s</span>
            </p>
            <p *ngIf="selectedUser()?.isActive !== false && !authStore.isLockedOut() && errorMessage()" class="text-xs font-semibold text-rose-600 animate-shake">
              {{ errorMessage() }}
            </p>
            <p *ngIf="selectedUser()?.isActive !== false && !authStore.isLockedOut() && !errorMessage()" class="text-[11px] text-slate-400">
              Type with numpad below or keyboard (0-9)
            </p>
          </div>
        </div>

        <!-- ── 4. ACTIVE LOCKOUT WARNING CARD ──────────────────────────────── -->
        <div *ngIf="authStore.isLockedOut() && selectedUser()?.isActive !== false" 
             class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-1.5 animate-fade-in">
          <div class="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <span class="material-symbols-outlined text-[22px]">timer</span>
          </div>
          <h4 class="text-xs font-bold text-rose-900">Security Lockout Active</h4>
          <p class="text-[11px] text-rose-700 leading-snug">
            Too many consecutive failed attempts. Keypad is disabled for 
            <strong class="font-mono">{{ authStore.lockoutSecondsRemaining() }} seconds</strong>.
          </p>
          <p class="text-[10px] text-rose-500 font-medium pt-1">
            (Lockout timer persists even if you reload or close the tab)
          </p>
        </div>

        <!-- ── 5. TOUCH / CLICK NUMPAD ─────────────────────────────────────── -->
        <div class="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto select-none"
             [class.opacity-40]="authStore.isLockedOut() || selectedUser()?.isActive === false"
             [class.pointer-events-none]="authStore.isLockedOut() || selectedUser()?.isActive === false">
          
          <button *ngFor="let num of [1, 2, 3, 4, 5, 6, 7, 8, 9]"
                  type="button"
                  (click)="enterDigit(num)"
                  class="h-13 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 text-slate-800 text-lg font-bold font-mono transition-all flex items-center justify-center cursor-pointer shadow-2xs hover:shadow-xs active:scale-95">
            {{ num }}
          </button>

          <!-- Clear Button -->
          <button type="button"
                  (click)="clearPin()"
                  class="h-13 rounded-2xl bg-slate-50 hover:bg-rose-50 active:bg-rose-100 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-600 text-xs font-bold font-mono transition-all flex items-center justify-center cursor-pointer active:scale-95"
                  title="Clear All">
            CLR
          </button>

          <!-- 0 Digit -->
          <button type="button"
                  (click)="enterDigit(0)"
                  class="h-13 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 text-slate-800 text-lg font-bold font-mono transition-all flex items-center justify-center cursor-pointer shadow-2xs hover:shadow-xs active:scale-95">
            0
          </button>

          <!-- Backspace Button -->
          <button type="button"
                  (click)="deleteDigit()"
                  class="h-13 rounded-2xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 text-slate-600 text-base font-bold transition-all flex items-center justify-center cursor-pointer shadow-2xs active:scale-95"
                  title="Delete Digit">
            <span class="material-symbols-outlined text-[20px]">backspace</span>
          </button>
        </div>

        <!-- ── 6. FORGOT PIN TRIGGER ───────────────────────────────────────── -->
        <div class="pt-2 text-center border-t border-slate-100">
          <button
            type="button"
            (click)="openForgotPinModal()"
            class="text-xs font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer inline-flex items-center gap-1">
            <span class="material-symbols-outlined text-[15px]">help</span>
            <span>Forgot 4-digit PIN?</span>
          </button>
        </div>

      </div>

      <!-- Quick PIN Helper for Fast Testing -->
      <div class="mt-4 p-3 rounded-2xl bg-white border border-slate-200 text-[11px] text-slate-500 max-w-sm w-full text-center space-y-1 shadow-2xs">
        <span class="font-bold text-slate-700 block uppercase tracking-wider text-[10px]">Default Seed PINs</span>
        <div class="flex items-center justify-center gap-3 font-mono text-xs">
          <span>Joemar: <strong class="text-brand-600">1234</strong></span>
          <span class="text-slate-300">•</span>
          <span>Rowel: <strong class="text-brand-600">2024</strong></span>
          <span class="text-slate-300">•</span>
          <span>Maria: <strong class="text-brand-600">5678</strong></span>
        </div>
      </div>

      <!-- Footer Info -->
      <p class="text-center text-[11px] text-slate-400 font-medium mt-4">
        Authorized Porbido Trucking &amp; Hauling Staff Only • Role Protected Access
      </p>

    </div>

    <!-- ── 7. FORGOT PIN / RESET LINK MODAL ──────────────────────────────── -->
    <div *ngIf="showForgotModal()"
         appModalTeleport
         class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fade-in"
         (click)="closeForgotPinModal()">
      
      <div class="card w-full max-w-md bg-white shadow-2xl rounded-2xl border border-slate-200 p-6 relative animate-scale-in"
           (click)="$event.stopPropagation()">
        
        <!-- Modal Header -->
        <div class="flex items-start justify-between gap-3 mb-4">
          <div class="flex items-center gap-2.5">
            <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-brand-600">
              <span class="material-symbols-outlined text-[22px]">lock_reset</span>
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Forgot Your 4-Digit PIN?</h3>
              <p class="text-xs text-slate-500">Manual email verification &amp; secure reset delivery</p>
            </div>
          </div>
          <button (click)="closeForgotPinModal()" class="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <!-- Success Notification: Email Dispatched -->
        <div *ngIf="forgotSuccess()" class="text-center py-2 space-y-4 animate-fade-in">
          <div class="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-2xs">
            <span class="material-symbols-outlined text-[30px]">mark_email_read</span>
          </div>

          <div class="space-y-1">
            <h3 class="text-base font-bold text-slate-900">Reset Link Sent to Email</h3>
            <p class="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
              We have verified your account and dispatched a secure 4-digit PIN reset link to:
            </p>
            <div class="inline-block px-3 py-1 bg-slate-100 border border-slate-200 rounded-lg text-xs font-mono font-bold text-slate-800 mt-1">
              {{ sentEmail() }}
            </div>
          </div>

          <div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-2.5 text-left">
            <span class="material-symbols-outlined text-[16px] text-amber-600 shrink-0 mt-0.5">schedule</span>
            <div class="space-y-0.5 leading-snug">
              <span class="font-bold">Check your inbox &amp; spam folder</span>
              <p class="text-amber-700">The link is valid for <strong>15 minutes</strong>. Open the link from your email to set your new 4-digit PIN.</p>
            </div>
          </div>

          <!-- Development Testing Helper (Discreet, expandable) -->
          <div *ngIf="devResetLink()" class="pt-2 border-t border-slate-100 text-left">
            <button
              type="button"
              (click)="showDevLink.set(!showDevLink())"
              class="text-[10px] font-semibold text-slate-400 hover:text-slate-600 flex items-center gap-1 cursor-pointer">
              <span class="material-symbols-outlined text-[13px]">{{ showDevLink() ? 'expand_less' : 'expand_more' }}</span>
              <span>Local Dev / QA Link Helper</span>
            </button>
            <div *ngIf="showDevLink()" class="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p class="text-[10px] text-slate-500 leading-tight">
                Direct URL to test PIN reset on localhost without opening email client:
              </p>
              <div class="flex items-center gap-1.5">
                <input [value]="devResetLink()" readonly class="form-input text-[10px] font-mono py-1 px-2 w-full select-all bg-white" />
                <button
                  type="button"
                  (click)="copyDevLink()"
                  class="btn-secondary text-[10px] py-1 px-2.5 whitespace-nowrap">
                  {{ copiedLink() ? 'Copied!' : 'Copy' }}
                </button>
                <a [href]="devResetLink()" class="btn-primary text-[10px] py-1 px-2.5 whitespace-nowrap">
                  Open →
                </a>
              </div>
            </div>
          </div>

          <div class="pt-2">
            <button
              type="button"
              (click)="closeForgotPinModal()"
              class="btn-primary text-xs py-2.5 px-6 w-full shadow-brand font-semibold">
              Return to Sign In
            </button>
          </div>
        </div>

        <!-- Form Input: Manual Email Entry -->
        <div *ngIf="!forgotSuccess()" class="space-y-4">
          <!-- Error Message Banner -->
          <div *ngIf="forgotError()" class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium flex items-start gap-2 animate-fade-in">
            <span class="material-symbols-outlined text-[16px] text-rose-500 shrink-0 mt-0.5">error</span>
            <span>{{ forgotError() }}</span>
          </div>

          <div>
            <label class="form-label uppercase text-[10px]">Registered User Email <span class="text-rose-500">*</span></label>
            <input
              type="email"
              [(ngModel)]="resetEmail"
              placeholder="Enter your registered email address..."
              class="form-input text-xs w-full py-2.5 px-3 rounded-xl font-medium"
              autocomplete="email"
              (keydown.enter)="submitForgotPin()"
            />
            <p class="text-[11px] text-slate-400 mt-1.5 leading-snug">
              Please enter your registered staff email. The system will verify that your account exists and is active before dispatching the PIN reset link.
            </p>
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              (click)="closeForgotPinModal()"
              class="btn-secondary text-xs py-2 px-3.5">
              Cancel
            </button>
            <button
              type="button"
              [disabled]="!resetEmail.trim() || isSendingReset()"
              (click)="submitForgotPin()"
              class="btn-primary text-xs py-2 px-4 shadow-brand inline-flex items-center gap-1.5 disabled:opacity-50">
              <span *ngIf="isSendingReset()" class="material-symbols-outlined text-[14px] animate-spin">progress_activity</span>
              <span>{{ isSendingReset() ? 'Checking Account...' : 'Send Reset Link' }}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  `
})
export class LoginComponent implements OnInit {
  authStore = inject(AuthStore);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  selectedUser = signal<UserAccount | null>(null);
  pin = signal<string>('');
  errorMessage = signal<string>('');

  // Forgot PIN Modal State
  showForgotModal = signal<boolean>(false);
  resetEmail = '';
  isSendingReset = signal<boolean>(false);
  forgotSuccess = signal<boolean>(false);
  sentEmail = signal<string>('');
  forgotError = signal<string>('');
  devResetLink = signal<string | null>(null);
  showDevLink = signal<boolean>(false);
  copiedLink = signal<boolean>(false);

  constructor() {
    effect(() => {
      const users = this.authStore.users();
      if (!this.selectedUser() && users.length > 0) {
        const firstActive = users.find(u => u.isActive !== false) || users[0];
        this.selectedUser.set(this.authStore.currentUser() || firstActive);
      }
    });
  }

  ngOnInit() {
    // Default select current active user or first active user
    const users = this.authStore.users();
    const current = this.authStore.currentUser();
    if (current && current.isActive !== false) {
      this.selectedUser.set(current);
    } else {
      const firstActive = users.find(u => u.isActive !== false) || (users.length > 0 ? users[0] : null);
      if (firstActive) {
        this.selectedUser.set(firstActive);
      }
    }
  }

  selectUser(user: UserAccount) {
    this.selectedUser.set(user);
    this.pin.set('');
    if (user.isActive === false) {
      this.errorMessage.set('This user account is deactivated.');
    } else {
      this.errorMessage.set('');
    }
  }

  getInitials(name: string): string {
    if (!name) return 'PT';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  enterDigit(digit: number) {
    if (this.authStore.isLockedOut()) return;
    if (this.selectedUser()?.isActive === false) return;
    if (this.pin().length >= 4) return;

    const next = this.pin() + digit;
    this.pin.set(next);
    this.errorMessage.set('');

    // Auto-verify upon entering 4th digit
    if (next.length === 4) {
      this.submitPin(next);
    }
  }

  deleteDigit() {
    if (this.authStore.isLockedOut()) return;
    if (this.selectedUser()?.isActive === false) return;
    const current = this.pin();
    if (current.length > 0) {
      this.pin.set(current.slice(0, -1));
      this.errorMessage.set('');
    }
  }

  clearPin() {
    this.pin.set('');
    this.errorMessage.set('');
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    // Only capture if not inside forgot modal inputs
    if (this.showForgotModal()) return;
    if (this.selectedUser()?.isActive === false) return;

    if (event.key >= '0' && event.key <= '9') {
      this.enterDigit(parseInt(event.key, 10));
    } else if (event.key === 'Backspace') {
      this.deleteDigit();
    } else if (event.key === 'Escape') {
      this.clearPin();
    }
  }

  submitPin(enteredPin: string) {
    const user = this.selectedUser();
    if (!user) {
      this.errorMessage.set('Please select a user account.');
      this.pin.set('');
      return;
    }

    if (user.isActive === false) {
      this.errorMessage.set('This account has been deactivated. Sign-in is disabled.');
      this.pin.set('');
      return;
    }

    const result = this.authStore.verifyPin(user.id, enteredPin);
    if (result.success) {
      // Check returnUrl query parameter or default to dashboard
      const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
      this.router.navigateByUrl(returnUrl);
    } else {
      this.errorMessage.set(result.message || 'Incorrect PIN.');
      this.pin.set('');
    }
  }

  openForgotPinModal() {
    // Strictly blank: user must manually enter their registered email
    this.resetEmail = '';
    this.forgotSuccess.set(false);
    this.sentEmail.set('');
    this.forgotError.set('');
    this.devResetLink.set(null);
    this.showDevLink.set(false);
    this.copiedLink.set(false);
    this.showForgotModal.set(true);
  }

  closeForgotPinModal() {
    this.showForgotModal.set(false);
    this.resetEmail = '';
    this.forgotSuccess.set(false);
    this.sentEmail.set('');
    this.forgotError.set('');
    this.devResetLink.set(null);
    this.showDevLink.set(false);
    this.copiedLink.set(false);
  }

  async submitForgotPin() {
    const emailToVerify = this.resetEmail.trim();
    if (!emailToVerify) {
      this.forgotError.set('Please enter your registered staff email address.');
      return;
    }

    this.isSendingReset.set(true);
    this.forgotError.set('');

    try {
      const res = await this.authStore.requestPinReset(emailToVerify);
      if (res.success) {
        this.forgotSuccess.set(true);
        this.sentEmail.set(res.email || emailToVerify);
        this.devResetLink.set(res.resetLink || null);
      } else {
        // If not registered or inactive, authStore returns explicit error and sends nothing
        this.forgotError.set(res.error || 'Unable to process PIN reset request.');
      }
    } catch {
      this.forgotError.set('Error communicating with authentication server.');
    } finally {
      this.isSendingReset.set(false);
    }
  }

  async copyDevLink() {
    const link = this.devResetLink();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      this.copiedLink.set(true);
      setTimeout(() => this.copiedLink.set(false), 2000);
    } catch {
      // Fallback
    }
  }
}
