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
              class="flex flex-col items-center p-3 rounded-2xl border text-center transition-all cursor-pointer group">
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
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            ACTIVE
          </span>
        </div>

        <!-- ── 3. 4-DIGIT PIN DISPLAY (DOTS) ───────────────────────────────── -->
        <div class="text-center space-y-2">
          <span class="text-xs font-semibold text-slate-600">Enter 4-Digit Security PIN</span>
          
          <!-- Visual PIN Dots -->
          <div class="flex items-center justify-center gap-3.5 py-1">
            <div *ngFor="let i of [0, 1, 2, 3]"
                 [ngClass]="pin().length > i ? 'bg-brand-600 border-brand-600 scale-110 shadow-sm' : 'bg-slate-100 border-slate-300'"
                 class="w-4 h-4 rounded-full border-2 transition-all duration-200">
            </div>
          </div>

          <!-- Status / Error / Remaining Attempts message -->
          <div class="min-h-[22px] flex items-center justify-center">
            <p *ngIf="authStore.isLockedOut()" class="text-xs font-bold text-rose-600 flex items-center gap-1 animate-shake">
              <span class="material-symbols-outlined text-[16px]">lock_clock</span>
              <span>Locked out! Try again in {{ authStore.lockoutSecondsRemaining() }}s</span>
            </p>
            <p *ngIf="!authStore.isLockedOut() && errorMessage()" class="text-xs font-semibold text-rose-600 animate-shake">
              {{ errorMessage() }}
            </p>
            <p *ngIf="!authStore.isLockedOut() && !errorMessage()" class="text-[11px] text-slate-400">
              Type with numpad below or keyboard (0-9)
            </p>
          </div>
        </div>

        <!-- ── 4. ACTIVE LOCKOUT WARNING CARD ──────────────────────────────── -->
        <div *ngIf="authStore.isLockedOut()" 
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
             [class.opacity-40]="authStore.isLockedOut()"
             [class.pointer-events-none]="authStore.isLockedOut()">
          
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
              <span class="material-symbols-outlined text-[22px]">mark_email_read</span>
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Forgot Your 4-Digit PIN?</h3>
              <p class="text-xs text-slate-500">We'll send a secure PIN reset link to your email</p>
            </div>
          </div>
          <button (click)="closeForgotPinModal()" class="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <!-- Success Notification -->
        <div *ngIf="resetSuccessLink()" class="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 mb-4 animate-fade-in">
          <div class="flex items-center gap-2 text-emerald-800 font-bold text-xs">
            <span class="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
            <span>Reset Link Successfully Generated!</span>
          </div>
          <p class="text-[11px] text-emerald-700 leading-relaxed">
            In production, this link is delivered directly to <strong class="font-bold">{{ resetEmail }}</strong>. For immediate testing, you can open it directly:
          </p>
          <a [href]="resetSuccessLink()"
             class="btn-primary text-xs py-2 px-3 w-full text-center block font-semibold shadow-xs">
            Open PIN Reset Link →
          </a>
        </div>

        <!-- Error Message -->
        <div *ngIf="forgotError()" class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium mb-3">
          {{ forgotError() }}
        </div>

        <!-- Form Input -->
        <div *ngIf="!resetSuccessLink()" class="space-y-4">
          <div>
            <label class="form-label uppercase text-[10px]">Registered User Email <span class="text-rose-500">*</span></label>
            <input
              type="email"
              [(ngModel)]="resetEmail"
              placeholder="e.g. joemar.porbido@gmail.com"
              class="form-input text-xs w-full py-2.5 px-3 rounded-xl"
            />
            <p class="text-[11px] text-slate-400 mt-1">
              Must match the email registered in your User Management profile.
            </p>
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              (click)="closeForgotPinModal()"
              class="btn-secondary text-xs py-2 px-3.5">
              Cancel
            </button>
            <button
              type="button"
              [disabled]="!resetEmail || isSendingReset()"
              (click)="submitForgotPin()"
              class="btn-primary text-xs py-2 px-4 shadow-brand inline-flex items-center gap-1.5 disabled:opacity-50">
              <span *ngIf="isSendingReset()" class="material-symbols-outlined text-[14px] animate-spin">progress_activity</span>
              <span>{{ isSendingReset() ? 'Sending...' : 'Send Reset Link' }}</span>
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
  resetSuccessLink = signal<string | null>(null);
  forgotError = signal<string>('');

  constructor() {
    effect(() => {
      const users = this.authStore.users();
      if (!this.selectedUser() && users.length > 0) {
        this.selectedUser.set(this.authStore.currentUser() || users[0]);
      }
    });
  }

  ngOnInit() {
    // Default select current user or first user
    const users = this.authStore.users();
    const current = this.authStore.currentUser();
    if (current) {
      this.selectedUser.set(current);
    } else if (users.length > 0) {
      this.selectedUser.set(users[0]);
    }
  }

  selectUser(user: UserAccount) {
    this.selectedUser.set(user);
    this.pin.set('');
    this.errorMessage.set('');
  }

  getInitials(name: string): string {
    if (!name) return 'PT';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  enterDigit(digit: number) {
    if (this.authStore.isLockedOut()) return;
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
      this.errorMessage.set('Please select an active user account.');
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
    this.resetEmail = this.selectedUser()?.email || '';
    this.resetSuccessLink.set(null);
    this.forgotError.set('');
    this.showForgotModal.set(true);
  }

  closeForgotPinModal() {
    this.showForgotModal.set(false);
    this.resetSuccessLink.set(null);
    this.forgotError.set('');
  }

  async submitForgotPin() {
    if (!this.resetEmail.trim()) return;

    this.isSendingReset.set(true);
    this.forgotError.set('');

    try {
      const res = await this.authStore.requestPinReset(this.resetEmail.trim());
      if (res.success && res.resetLink) {
        this.resetSuccessLink.set(res.resetLink);
      } else {
        this.forgotError.set(res.error || 'Failed to generate reset link.');
      }
    } catch {
      this.forgotError.set('Error communicating with authentication server.');
    } finally {
      this.isSendingReset.set(false);
    }
  }
}
