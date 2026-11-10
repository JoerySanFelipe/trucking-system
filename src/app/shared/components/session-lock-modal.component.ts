import { Component, inject, signal, HostListener, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthStore } from '../../core/application/stores/auth.store';
import { ModalTeleportDirective } from '../directives/modal-teleport.directive';

@Component({
  selector: 'app-session-lock-modal',
  standalone: true,
  imports: [CommonModule, ModalTeleportDirective],
  template: `
    <div
      *ngIf="authStore.isSessionLocked() && authStore.currentUser()"
      appModalTeleport
      class="fixed inset-0 z-[250] flex items-center justify-center p-4 overflow-y-auto select-none bg-slate-900/80 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-modal-title">

      <!-- Modal Card -->
      <div
        (click)="$event.stopPropagation()"
        class="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-7 flex flex-col items-center text-center animate-scale-in">

        <!-- Header Status Badge -->
        <div class="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold uppercase tracking-wider mb-5">
          <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          <span class="material-symbols-outlined text-[14px]">lock</span>
          <span>Session Locked</span>
        </div>

        <!-- User Profile Card -->
        <div class="flex flex-col items-center mb-5">
          <div
            class="w-16 h-16 rounded-2xl bg-gradient-to-tr flex items-center justify-center text-white font-bold text-xl shadow-md mb-2.5"
            [ngClass]="currentUser()?.avatarColor || 'from-blue-900 to-blue-600'">
            {{ userInitials() }}
          </div>
          <h2 id="lock-modal-title" class="text-base font-bold text-slate-900 tracking-tight leading-tight">
            {{ currentUser()?.name }}
          </h2>
          <p class="text-xs text-slate-500 font-medium mt-0.5">
            {{ currentUser()?.roleLabel }} • <span class="font-mono text-[11px] text-slate-400">{{ currentUser()?.email }}</span>
          </p>
        </div>

        <!-- Inactivity Notice -->
        <p class="text-xs text-slate-500 mb-5 px-3 leading-relaxed">
          Session locked due to 25 minutes of inactivity or manual lock. Enter your 4-digit PIN to resume.
        </p>

        <!-- 4-Digit PIN Dot Display -->
        <div class="flex items-center justify-center gap-3.5 mb-4 py-1">
          <div
            *ngFor="let dot of [0, 1, 2, 3]; let i = index"
            [class.border-brand-600]="pin().length > i"
            [class.bg-brand-600]="pin().length > i"
            [class.scale-110]="pin().length === i"
            class="w-4 h-4 rounded-full border-2 border-slate-300 transition-all duration-150">
          </div>
        </div>

        <!-- Lockout / Error Message Alert -->
        <div class="min-h-[26px] mb-4 w-full flex items-center justify-center">
          <div *ngIf="authStore.isLockedOut()" class="w-full p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-center gap-1.5 animate-shake">
            <span class="material-symbols-outlined text-[16px]">lock_clock</span>
            <span>Locked out! Retry in {{ authStore.lockoutSecondsRemaining() }}s</span>
          </div>

          <div *ngIf="!authStore.isLockedOut() && errorMessage()" class="w-full p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-center gap-1.5 animate-shake">
            <span class="material-symbols-outlined text-[16px]">error</span>
            <span>{{ errorMessage() }}</span>
          </div>
        </div>

        <!-- Tactile Numeric Keypad -->
        <div class="grid grid-cols-3 gap-2.5 w-60 mb-6">
          <button
            *ngFor="let digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]"
            (click)="appendDigit(digit.toString())"
            [disabled]="authStore.isLockedOut() || isSubmitting()"
            type="button"
            class="h-12 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-base font-bold text-slate-800 transition-all active:scale-95 flex items-center justify-center disabled:opacity-40 cursor-pointer">
            {{ digit }}
          </button>

          <!-- Clear -->
          <button
            (click)="clearPin()"
            [disabled]="authStore.isLockedOut() || isSubmitting() || pin().length === 0"
            type="button"
            class="h-12 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-xs font-semibold text-slate-500 transition-all active:scale-95 flex items-center justify-center disabled:opacity-40 cursor-pointer">
            Clear
          </button>

          <!-- Zero -->
          <button
            (click)="appendDigit('0')"
            [disabled]="authStore.isLockedOut() || isSubmitting()"
            type="button"
            class="h-12 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-base font-bold text-slate-800 transition-all active:scale-95 flex items-center justify-center disabled:opacity-40 cursor-pointer">
            0
          </button>

          <!-- Backspace -->
          <button
            (click)="deleteDigit()"
            [disabled]="authStore.isLockedOut() || isSubmitting() || pin().length === 0"
            type="button"
            class="h-12 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200/80 text-slate-600 transition-all active:scale-95 flex items-center justify-center disabled:opacity-40 cursor-pointer">
            <span class="material-symbols-outlined text-[18px]">backspace</span>
          </button>
        </div>

        <!-- Footer Actions (Switch User / Log Out) -->
        <div class="pt-3 border-t border-slate-100 w-full flex items-center justify-center">
          <button
            (click)="switchAccount()"
            type="button"
            class="text-xs font-semibold text-slate-500 hover:text-rose-600 transition-colors flex items-center gap-1.5 cursor-pointer py-1 px-3 rounded-lg hover:bg-slate-50">
            <span class="material-symbols-outlined text-[16px]">logout</span>
            <span>Switch User / Sign Out</span>
          </button>
        </div>

      </div>

    </div>
  `,
  styles: [`
    @keyframes shake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-4px); }
      40%, 80% { transform: translateX(4px); }
    }
    .animate-shake {
      animation: shake 0.3s ease-in-out;
    }
  `]
})
export class SessionLockModalComponent {
  authStore = inject(AuthStore);
  private router = inject(Router);

  currentUser = this.authStore.currentUser;

  pin = signal<string>('');
  errorMessage = signal<string>('');
  isSubmitting = signal<boolean>(false);

  constructor() {
    // When lock opens or closes, reset local state
    effect(() => {
      const locked = this.authStore.isSessionLocked();
      if (!locked) {
        this.pin.set('');
        this.errorMessage.set('');
      }
    });
  }

  userInitials(): string {
    const user = this.currentUser();
    if (!user || !user.name) return 'PT';
    const parts = user.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  appendDigit(digit: string) {
    if (this.authStore.isLockedOut() || this.isSubmitting()) return;
    if (this.pin().length >= 4) return;

    this.errorMessage.set('');
    const nextPin = this.pin() + digit;
    this.pin.set(nextPin);

    // Auto-verify on 4th digit
    if (nextPin.length === 4) {
      this.submitUnlock(nextPin);
    }
  }

  deleteDigit() {
    if (this.authStore.isLockedOut() || this.isSubmitting()) return;
    this.errorMessage.set('');
    if (this.pin().length > 0) {
      this.pin.set(this.pin().slice(0, -1));
    }
  }

  clearPin() {
    if (this.authStore.isLockedOut() || this.isSubmitting()) return;
    this.errorMessage.set('');
    this.pin.set('');
  }

  private submitUnlock(enteredPin: string) {
    this.isSubmitting.set(true);

    try {
      const result = this.authStore.unlockSession(enteredPin);
      if (!result.success) {
        this.errorMessage.set(result.message || 'Incorrect PIN code.');
        this.pin.set('');
      } else {
        this.pin.set('');
        this.errorMessage.set('');
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }

  switchAccount() {
    this.pin.set('');
    this.errorMessage.set('');
    this.authStore.logout();
    this.router.navigate(['/login']);
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardEvent(event: KeyboardEvent) {
    if (!this.authStore.isSessionLocked() || !this.currentUser()) return;

    if (event.key >= '0' && event.key <= '9') {
      this.appendDigit(event.key);
    } else if (event.key === 'Backspace') {
      this.deleteDigit();
    } else if (event.key === 'Escape') {
      this.clearPin();
    }
  }
}

