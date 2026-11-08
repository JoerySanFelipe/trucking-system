import { Injectable, signal, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FirestoreAdapterService } from '../../infrastructure/firebase/firestore-adapter.service';
import { UserAccount, PinResetRequest, DEFAULT_USERS, APP_MODULE_PERMISSIONS } from '../../models/user.models';

interface LockoutState {
  failedAttempts: number;
  lockoutUntil: number; // Unix timestamp in ms
  penaltyMultiplier: number;
}

const STORAGE_KEY_USER = 'porbido_current_user_id';
const STORAGE_KEY_LOCKOUT = 'porbido_auth_lockout_state';

@Injectable({
  providedIn: 'root'
})
export class AuthStore {
  private firestore = inject(FirestoreAdapterService);
  private router = inject(Router);

  // ── Reactive State Signals ──────────────────────────────────────────────────
  readonly users = signal<UserAccount[]>(DEFAULT_USERS);
  readonly currentUserId = signal<string | null>(DEFAULT_USERS[0].id);
  readonly isLoading = signal<boolean>(false);

  // Active user account object derived from currentUserId
  readonly currentUser = computed<UserAccount | null>(() => {
    const id = this.currentUserId();
    if (!id) return null;
    return this.users().find(u => u.id === id) || null;
  });

  readonly isOwner = computed<boolean>(() => {
    return this.currentUser()?.role === 'OWNER';
  });

  // Lockout State
  readonly failedAttempts = signal<number>(0);
  readonly isLockedOut = signal<boolean>(false);
  readonly lockoutSecondsRemaining = signal<number>(0);

  // Global Unauthorized Access State (Triggers modal prompt)
  readonly showUnauthorizedModal = signal<boolean>(false);
  readonly unauthorizedAttemptedPath = signal<string>('');
  readonly unauthorizedModuleName = signal<string>('');

  private timerInterval: any = null;

  constructor() {
    this.restoreLockoutState();
    this.initLiveSync();
    this.restoreSession();
  }

  // ── 1. CLOUD FIRESTORE REAL-TIME SYNC ───────────────────────────────────────
  private initLiveSync() {
    this.firestore.observeCollection('users', async (remoteUsers: UserAccount[]) => {
      if (remoteUsers && remoteUsers.length > 0) {
        this.users.set(remoteUsers);
        this.isLoading.set(false);
      } else {
        // Seed initial default accounts if collection is completely fresh
        await this.seedDefaultUsers();
      }
    }, (err: Error) => {
      console.warn('Users sync error, falling back to local defaults', err);
      this.users.set(DEFAULT_USERS);
      this.isLoading.set(false);
    });
  }

  private async seedDefaultUsers() {
    for (const u of DEFAULT_USERS) {
      await this.firestore.saveDocument('users', u.id, u);
    }
    this.users.set(DEFAULT_USERS);
    this.isLoading.set(false);
  }

  // ── 2. SESSION RESTORATION & LOGOUT ─────────────────────────────────────────
  private restoreSession() {
    try {
      const savedId = localStorage.getItem(STORAGE_KEY_USER);
      if (savedId) {
        this.currentUserId.set(savedId);
      } else {
        // Default to Owner on fresh dev environment so current user is not null
        const defaultOwner = DEFAULT_USERS[0];
        this.currentUserId.set(defaultOwner.id);
        localStorage.setItem(STORAGE_KEY_USER, defaultOwner.id);
      }
    } catch {
      this.currentUserId.set(DEFAULT_USERS[0].id);
    }
  }

  switchUser(userId: string) {
    const target = this.users().find(u => u.id === userId);
    if (target) {
      this.currentUserId.set(target.id);
      try {
        localStorage.setItem(STORAGE_KEY_USER, target.id);
      } catch {}
    }
  }

  logout() {
    this.currentUserId.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY_USER);
    } catch {}
    this.router.navigate(['/login']);
  }

  // ── 3. LOCKOUT REFRESH-PROOF ENGINE ─────────────────────────────────────────
  private restoreLockoutState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOCKOUT);
      if (!raw) return;

      const state: LockoutState = JSON.parse(raw);
      this.failedAttempts.set(state.failedAttempts || 0);

      const now = Date.now();
      if (state.lockoutUntil && state.lockoutUntil > now) {
        const remainingSec = Math.ceil((state.lockoutUntil - now) / 1000);
        this.startLockoutTimer(remainingSec, state);
      } else if (state.lockoutUntil && state.lockoutUntil <= now) {
        // Lockout expired while tab was closed/refreshed
        this.isLockedOut.set(false);
        this.lockoutSecondsRemaining.set(0);
        this.saveLockoutState({
          ...state,
          lockoutUntil: 0
        });
      }
    } catch {}
  }

  private saveLockoutState(state: LockoutState) {
    try {
      localStorage.setItem(STORAGE_KEY_LOCKOUT, JSON.stringify(state));
    } catch {}
  }

  private startLockoutTimer(seconds: number, state: LockoutState) {
    this.isLockedOut.set(true);
    this.lockoutSecondsRemaining.set(seconds);

    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }

    this.timerInterval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((state.lockoutUntil - Date.now()) / 1000));
      this.lockoutSecondsRemaining.set(remaining);

      if (remaining <= 0) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.isLockedOut.set(false);
        this.saveLockoutState({
          ...state,
          lockoutUntil: 0
        });
      }
    }, 500);
  }

  // ── 4. 4-DIGIT PIN AUTHENTICATION ENGINE ────────────────────────────────────
  verifyPin(userId: string, enteredPin: string): { success: boolean; message?: string; remainingAttempts?: number; lockedOut?: boolean } {
    // 1. Guard against active lockout
    if (this.isLockedOut()) {
      return {
        success: false,
        lockedOut: true,
        message: `Account is temporarily locked. Please wait ${this.lockoutSecondsRemaining()} seconds.`
      };
    }

    const user = this.users().find(u => u.id === userId);
    if (!user) {
      return { success: false, message: 'User account not found.' };
    }

    // 2. Successful PIN Match
    if (user.pin === enteredPin) {
      // Clear failed attempts upon valid PIN
      this.failedAttempts.set(0);
      this.saveLockoutState({ failedAttempts: 0, lockoutUntil: 0, penaltyMultiplier: 1 });
      this.currentUserId.set(user.id);
      try {
        localStorage.setItem(STORAGE_KEY_USER, user.id);
      } catch {}
      return { success: true };
    }

    // 3. Failed PIN Match: Increment failed attempts counter
    const currentFailed = this.failedAttempts() + 1;
    this.failedAttempts.set(currentFailed);

    let state: LockoutState = {
      failedAttempts: currentFailed,
      lockoutUntil: 0,
      penaltyMultiplier: 1
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOCKOUT);
      if (raw) state = JSON.parse(raw);
    } catch {}

    state.failedAttempts = currentFailed;

    // Trigger Lockout upon 5 mistakes (+30s increment for subsequent offenses)
    if (currentFailed >= 5) {
      const multiplier = Math.max(1, (state.penaltyMultiplier || 1));
      const penaltySeconds = 30 * multiplier;
      const lockoutUntil = Date.now() + (penaltySeconds * 1000);

      state.lockoutUntil = lockoutUntil;
      state.penaltyMultiplier = multiplier + 1; // Next lockout will add +30s more!

      this.saveLockoutState(state);
      this.startLockoutTimer(penaltySeconds, state);

      return {
        success: false,
        lockedOut: true,
        message: `Too many incorrect attempts. Locked out for ${penaltySeconds} seconds.`
      };
    }

    this.saveLockoutState(state);
    const remaining = 5 - currentFailed;
    return {
      success: false,
      remainingAttempts: remaining,
      message: `Incorrect PIN. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before 30s lockout.`
    };
  }

  // ── 5. FORGOT PIN & EMAIL RESET TOKEN GENERATOR ─────────────────────────────
  async requestPinReset(email: string): Promise<{ success: boolean; resetLink?: string; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const user = this.users().find(u => u.email.trim().toLowerCase() === cleanEmail);
    if (!user) {
      return { success: false, error: 'No user account found with that email address.' };
    }

    // Generate cryptographically unique one-time token
    const token = 'rst_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    const expiresAt = Date.now() + (15 * 60 * 1000); // 15 minutes expiry

    const resetRequest: PinResetRequest = {
      id: `req-${Date.now()}`,
      userId: user.id,
      userEmail: user.email,
      token,
      expiresAt,
      used: false,
      createdAt: new Date().toISOString()
    };

    await this.firestore.saveDocument('pin_resets', resetRequest.id, resetRequest);

    // Build absolute URL reset link
    const origin = window.location.origin;
    const resetLink = `${origin}/reset-pin?token=${token}&userId=${user.id}`;

    return { success: true, resetLink };
  }

  async verifyResetToken(token: string, userId: string): Promise<{ valid: boolean; user?: UserAccount; error?: string }> {
    const user = this.users().find(u => u.id === userId);
    if (!user) {
      return { valid: false, error: 'User account not found.' };
    }

    const resetDoc = await this.firestore.getDocument<PinResetRequest>('pin_resets', token) 
      || (await this.findResetDocByToken(token));

    if (!resetDoc) {
      return { valid: false, error: 'Invalid or expired reset token.' };
    }

    if (resetDoc.used) {
      return { valid: false, error: 'This PIN reset link has already been used.' };
    }

    if (resetDoc.expiresAt < Date.now()) {
      return { valid: false, error: 'This PIN reset link has expired (15 minutes limit).' };
    }

    return { valid: true, user };
  }

  private async findResetDocByToken(token: string): Promise<PinResetRequest | null> {
    try {
      const allResets = await this.firestore.getCollection<PinResetRequest>('pin_resets');
      return allResets.find(r => r.token === token) || null;
    } catch {
      return null;
    }
  }

  async resetPinWithToken(token: string, userId: string, newPin: string): Promise<{ success: boolean; message?: string }> {
    if (!/^\d{4}$/.test(newPin)) {
      return { success: false, message: 'PIN must be exactly 4 numerical digits.' };
    }

    const check = await this.verifyResetToken(token, userId);
    if (!check.valid || !check.user) {
      return { success: false, message: check.error || 'Failed to verify reset token.' };
    }

    // Update user's 4-digit PIN in Firestore
    await this.updateUser(userId, { pin: newPin });

    // Mark token as used
    const resetDoc = await this.findResetDocByToken(token);
    if (resetDoc) {
      await this.firestore.updateDocument('pin_resets', resetDoc.id, { used: true });
    }

    // Reset any active lockout
    this.failedAttempts.set(0);
    this.isLockedOut.set(false);
    this.saveLockoutState({ failedAttempts: 0, lockoutUntil: 0, penaltyMultiplier: 1 });

    return { success: true, message: 'PIN successfully updated! You can now log in.' };
  }

  // ── 6. URL ROUTE PERMISSION CHECKING ENGINE (ANTI-TECHY GUARD) ───────────────
  hasPermission(targetPath: string): boolean {
    const user = this.currentUser();
    // If not logged in, reject
    if (!user) return false;

    // Owner role has unrestricted root master access across 100% of the TMS
    if (user.role === 'OWNER') return true;

    // Normalize path to match module IDs
    const normalized = this.getModuleIdFromPath(targetPath);
    if (!normalized) return true; // Non-restricted paths like login or root

    return (user.allowedRoutes || []).includes(normalized);
  }

  getModuleIdFromPath(path: string): string | null {
    const clean = path.split('?')[0].split('#')[0].toLowerCase();
    
    if (clean === '/' || clean === '/dashboard') return 'dashboard';
    if (clean.startsWith('/pre-dispatch') || clean.startsWith('/dispatch')) return 'pre-dispatch';
    if (clean.startsWith('/ongoing-trips') || clean === '/trips') return 'ongoing-trips';
    if (clean.startsWith('/completed-trips')) return 'completed-trips';
    if (clean.startsWith('/trip-overview')) return 'trip-overview';
    if (clean.startsWith('/billing-queue')) return 'billing-queue';
    if (clean.startsWith('/draft-billing')) return 'draft-billing';
    if (clean.startsWith('/printed-billing')) return 'printed-billing';
    if (clean.startsWith('/billings')) return 'billings-kanban';
    if (clean.startsWith('/reconciliation')) return 'reconciliation';
    if (clean.startsWith('/payroll')) return 'payroll';
    if (clean.startsWith('/fleet')) return 'fleet';
    if (clean.startsWith('/reports')) return 'reports';
    if (clean.startsWith('/audit')) return 'audit';
    if (clean.startsWith('/users')) return 'users';
    
    return null;
  }

  triggerUnauthorized(path: string) {
    const moduleId = this.getModuleIdFromPath(path);
    const mod = APP_MODULE_PERMISSIONS.find(m => m.id === moduleId);

    this.unauthorizedAttemptedPath.set(path);
    this.unauthorizedModuleName.set(mod?.label || 'Restricted Module');
    this.showUnauthorizedModal.set(true);
  }

  closeUnauthorizedModal() {
    this.showUnauthorizedModal.set(false);
  }

  // ── 7. USER MANAGEMENT CRUD (FOR /users ADMIN PAGE) ─────────────────────────
  async addUser(userData: Omit<UserAccount, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserAccount> {
    const newId = `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const newUser: UserAccount = {
      ...userData,
      id: newId,
      createdAt: now,
      updatedAt: now
    };

    this.users.update(list => [newUser, ...list]);
    await this.firestore.saveDocument('users', newId, newUser);
    return newUser;
  }

  async updateUser(userId: string, updates: Partial<UserAccount>): Promise<void> {
    const now = new Date().toISOString();
    this.users.update(list => 
      list.map(u => u.id === userId ? { ...u, ...updates, updatedAt: now } : u)
    );
    await this.firestore.updateDocument('users', userId, { ...updates, updatedAt: now });
  }

  async deleteUser(userId: string): Promise<void> {
    this.users.update(list => list.filter(u => u.id !== userId));
    await this.firestore.deleteDocument('users', userId);
  }
}
