import { Component, inject, computed, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SidebarComponent } from './shared/components/sidebar.component';
import { UnauthorizedModalComponent } from './shared/components/unauthorized-modal.component';
import { SessionLockModalComponent } from './shared/components/session-lock-modal.component';
import { AuthStore } from './core/application/stores/auth.store';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, SidebarComponent, UnauthorizedModalComponent, SessionLockModalComponent],
  template: `
    <!-- ── Public / Auth Views (Login, Reset PIN) ─────────────── -->
    <div *ngIf="isAuthRoute()" class="min-h-screen bg-slate-50 font-sans antialiased">
      <router-outlet></router-outlet>
      <app-unauthorized-modal></app-unauthorized-modal>
    </div>

    <!-- ── Main Application Shell ───────────────────────────── -->
    <div *ngIf="!isAuthRoute()" class="min-h-screen flex font-sans antialiased" style="background: #F8FAFC;">

      <!-- ── Sidebar (fixed) ──────────────────────────────── -->
      <app-sidebar #sidebar></app-sidebar>

      <!-- ── Main Content Area ───────────────────────────── -->
      <div class="flex-1 flex flex-col min-w-0 transition-all duration-300"
           [style.paddingLeft]="sidebar.isCollapsed() ? '4.5rem' : '14rem'">

        <!-- Top App Header -->
        <header class="bg-white border-b border-slate-200 sticky top-0 z-30 h-16 flex items-center justify-between px-5"
                style="box-shadow: 0 1px 6px rgba(0,0,0,0.04);">

          <!-- Mobile hamburger spacer -->
          <div class="md:hidden w-10"></div>

          <!-- Rate ticker widget (desktop) -->
          <div class="hidden sm:flex items-center gap-2.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-brand-200 transition-colors cursor-default ml-2 md:ml-0">
            <div class="w-7 h-7 rounded-lg flex items-center justify-center bg-blue-50">
              <span class="material-symbols-outlined text-[16px] text-brand-600">trending_up</span>
            </div>
            <div>
              <div class="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Subic → Pulilan Rate</div>
              <div class="flex items-center gap-1.5 mt-0.5">
                <span class="text-xs font-bold text-slate-900">₱1,100<span class="text-[10px] text-slate-400 font-medium">/ton</span></span>
                <span class="text-[9px] font-bold px-1.5 py-0.5 rounded" style="background:#F0FDF4; color:#15803D; border: 1px solid #BBF7D0;">ACTIVE</span>
              </div>
            </div>
            <!-- Sparkline -->
            <div class="w-14 h-5 hidden sm:block">
              <svg class="w-full h-full overflow-visible" viewBox="0 0 56 20">
                <defs>
                  <linearGradient id="hdrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#2563EB" stop-opacity="0.25"/>
                    <stop offset="100%" stop-color="#2563EB" stop-opacity="0"/>
                  </linearGradient>
                </defs>
                <path d="M0 15 Q14 10,28 12 T56 4 L56 20 L0 20 Z" fill="url(#hdrGrad)"/>
                <path d="M0 15 Q14 10,28 12 T56 4" fill="none" stroke="#2563EB" stroke-width="1.5" stroke-linecap="round"/>
                <circle cx="56" cy="4" r="2" fill="#2563EB"/>
              </svg>
            </div>
          </div>

          <!-- Right Side Actions -->
          <div class="flex items-center gap-3">

            <!-- Search (desktop) -->
            <div class="hidden lg:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 cursor-text hover:border-brand-200 transition-colors" style="min-width:220px;">
              <span class="material-symbols-outlined text-[16px] text-slate-400">search</span>
              <span class="text-xs font-medium text-slate-400">Search TLO, driver, plate…</span>
              <span class="ml-auto text-[10px] bg-white border border-slate-200 rounded px-1 py-0.5 text-slate-300 font-medium">⌘K</span>
            </div>

            <!-- Notifications -->
            <button class="relative p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center" title="Notifications">
              <span class="material-symbols-outlined text-[20px]">notifications</span>
              <span class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white" style="background:#D97706;"></span>
            </button>

            <!-- Lock Session Button -->
            <button
              (click)="lockSession()"
              type="button"
              class="relative p-2 rounded-xl text-slate-400 hover:text-amber-700 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all cursor-pointer flex items-center justify-center group"
              title="Lock Session (25-min auto-lock active)">
              <span class="material-symbols-outlined text-[20px] group-hover:text-amber-600 transition-colors">lock</span>
            </button>

            <!-- User Profile & Dropdown -->
            <div class="relative">
              <div
                (click)="toggleUserDropdown($event)"
                class="flex items-center gap-2.5 border-l border-slate-100 pl-3 cursor-pointer py-1 select-none hover:opacity-90">
                <div class="w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold text-xs shadow-sm bg-gradient-to-tr"
                     [ngClass]="authStore.currentUser()?.avatarColor || 'from-blue-900 to-blue-600'">
                  {{ userInitials() }}
                </div>
                <div class="hidden sm:block text-left">
                  <p class="text-xs font-bold text-slate-800 leading-tight">
                    {{ authStore.currentUser()?.name || 'Joemar Porbido' }}
                  </p>
                  <p class="text-[10px] text-slate-400 font-medium">
                    {{ authStore.currentUser()?.roleLabel || 'Staff Portal' }}
                  </p>
                </div>
                <span class="material-symbols-outlined text-slate-400 text-[18px]">expand_more</span>
              </div>

              <!-- Dropdown Menu -->
              <div
                *ngIf="isUserDropdownOpen()"
                (click)="$event.stopPropagation()"
                class="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 animate-fade-in">
                
                <div class="px-3.5 py-2 border-b border-slate-100">
                  <p class="text-xs font-bold text-slate-900 truncate">{{ authStore.currentUser()?.name }}</p>
                  <p class="text-[10px] text-slate-400 font-mono truncate">{{ authStore.currentUser()?.email }}</p>
                  <span class="inline-block mt-1 badge-brand text-[9px] py-0 px-1">
                    {{ authStore.currentUser()?.roleLabel }}
                  </span>
                </div>

                <div class="py-1">
                  <button
                    *ngIf="authStore.isOwner() || authStore.hasPermission('users')"
                    (click)="goToUsers()"
                    class="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[16px] text-slate-400">manage_accounts</span>
                    <span>User Management</span>
                  </button>

                  <button
                    (click)="lockSession()"
                    class="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[16px] text-amber-600">lock</span>
                    <span>Lock Session</span>
                  </button>

                  <button
                    (click)="logout()"
                    class="w-full text-left px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors">
                    <span class="material-symbols-outlined text-[16px]">logout</span>
                    <span>Switch User / Sign Out</span>
                  </button>
                </div>
              </div>
            </div>

          </div>
        </header>

        <!-- ── Page Content ─────────────────────────────── -->
        <main class="flex-1 w-full px-6 py-6">
          <router-outlet></router-outlet>
        </main>

      </div>

      <!-- Global Unauthorized Interceptor Modal -->
      <app-unauthorized-modal></app-unauthorized-modal>

      <!-- Global Session Inactivity & Manual Lock Modal -->
      <app-session-lock-modal></app-session-lock-modal>
    </div>
  `
})
export class AppComponent {
  title = 'porbido-tms'; // v2.1-auth-ready
  router = inject(Router);
  authStore = inject(AuthStore);

  currentUrl = signal<string>(this.router.url);
  isUserDropdownOpen = signal<boolean>(false);

  isAuthRoute = computed(() => {
    const url = this.currentUrl();
    return url.startsWith('/login') || url.startsWith('/reset-pin');
  });

  userInitials = computed(() => {
    const user = this.authStore.currentUser();
    if (!user || !user.name) return 'JP';
    const parts = user.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  });

  constructor() {
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe((event: any) => {
        this.currentUrl.set(event.urlAfterRedirects || event.url);
        this.isUserDropdownOpen.set(false);
      });
  }

  toggleUserDropdown(event: Event) {
    event.stopPropagation();
    this.isUserDropdownOpen.update(v => !v);
  }

  goToUsers() {
    this.isUserDropdownOpen.set(false);
    this.router.navigate(['/users']);
  }

  lockSession() {
    this.isUserDropdownOpen.set(false);
    this.authStore.lockSession();
  }

  logout() {
    this.isUserDropdownOpen.set(false);
    this.authStore.logout();
    this.router.navigate(['/login']);
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.isUserDropdownOpen.set(false);
  }
}
