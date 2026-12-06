import { Component, inject, computed, signal, HostListener } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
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
    <div *ngIf="isAuthRoute()" class="min-h-[100dvh] bg-slate-50 font-sans antialiased">
      <router-outlet></router-outlet>
      <app-unauthorized-modal></app-unauthorized-modal>
    </div>

    <!-- ── Main Application Shell ───────────────────────────── -->
    <div *ngIf="!isAuthRoute()" class="min-h-[100dvh] flex font-sans antialiased" style="background: #F8FAFC;">

      <!-- ── Sidebar / Tablet Touch Rail ──────────────────── -->
      <app-sidebar #sidebar></app-sidebar>

      <!-- ── Main Content Area (0px mobile, 80px rail, 224px expanded) ── -->
      <div class="flex-1 flex flex-col min-w-0 transition-all duration-300"
           [ngClass]="sidebar.isCollapsed() ? 'md:pl-20' : 'md:pl-56'">

        <!-- Sticky Top App & Touch Navigation Header -->
        <header class="bg-white border-b border-slate-200 sticky top-0 z-30 h-14 lg:h-16 flex items-center justify-between gap-2 px-3 sm:px-4 lg:px-6"
                style="box-shadow: 0 1px 6px rgba(0,0,0,0.04); padding-top: env(safe-area-inset-top, 0px);">

          <!-- Left: Mobile Menu + Touch Back Button + Active Screen Context + Desktop Rate Ticker -->
          <div class="flex items-center gap-2 sm:gap-2.5 min-w-0">

            <!-- Mobile Hamburger Trigger (< 768px) -->
            <button
              type="button"
              (click)="sidebar.toggleMobileMenu()"
              aria-label="Open navigation menu"
              class="md:hidden w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition">
              <span class="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>
            </button>

            <!-- Touch-Friendly Back Button (Always ready on sub-pages or navigation history) -->
            <button
              *ngIf="canNavigateBack()"
              type="button"
              (click)="navigateBack()"
              aria-label="Go back to previous screen"
              class="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-slate-50 hover:bg-brand-50 active:scale-95 text-slate-700 hover:text-brand-600 border border-slate-200 hover:border-brand-200 inline-flex items-center gap-1 text-xs font-semibold shrink-0 cursor-pointer transition">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
              <span>Back</span>
            </button>

            <!-- Breadcrumb & Current Screen Context -->
            <div class="min-w-0 pr-1">
              <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none truncate">
                {{ activeRouteMeta().section }}
              </div>
              <div class="text-xs sm:text-sm font-semibold text-slate-800 leading-tight truncate mt-0.5">
                {{ activeRouteMeta().title }}
              </div>
            </div>

            <!-- Rate ticker widget (wide desktop >= 1280px so tablet header stays uncluttered) -->
            <div class="hidden xl:flex items-center gap-2.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-brand-200 transition-colors cursor-default ml-2 shrink-0">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center bg-blue-50">
                <span class="material-symbols-outlined text-[16px] text-brand-600" aria-hidden="true">trending_up</span>
              </div>
              <div>
                <div class="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Subic → Pulilan Rate</div>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="text-xs font-bold text-slate-900">₱1,100<span class="text-[10px] text-slate-400 font-medium">/ton</span></span>
                  <span class="text-[9px] font-bold px-1.5 py-0.5 rounded" style="background:#F0FDF4; color:#15803D; border: 1px solid #BBF7D0;">ACTIVE</span>
                </div>
              </div>
              <div class="w-14 h-5">
                <svg class="w-full h-full overflow-visible" viewBox="0 0 56 20" aria-hidden="true">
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
          </div>

          <!-- Right Side Actions -->
          <div class="flex items-center gap-1.5 sm:gap-2.5 shrink-0">

            <!-- Quick New Dispatch Touch Shortcut (Tablet & Desktop, hidden when already on /pre-dispatch) -->
            <button
              *ngIf="!currentUrl().startsWith('/pre-dispatch') && authStore.hasPermission('pre-dispatch')"
              type="button"
              (click)="router.navigate(['/pre-dispatch'])"
              class="hidden sm:inline-flex h-9 sm:h-10 px-3 rounded-xl bg-brand-50 hover:bg-brand-100 active:scale-95 text-brand-600 border border-brand-200 items-center gap-1.5 text-xs font-semibold cursor-pointer transition">
              <span class="material-symbols-outlined text-[17px]" aria-hidden="true">add_circle</span>
              <span class="hidden md:inline">Dispatch</span>
            </button>

            <!-- Notifications -->
            <button
              type="button"
              aria-label="Notifications"
              class="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer flex items-center justify-center"
              title="Notifications">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">notifications</span>
              <span class="absolute top-2 right-2 w-2 h-2 rounded-full ring-2 ring-white" style="background:#D97706;"></span>
            </button>

            <!-- Lock Session Button -->
            <button
              (click)="lockSession()"
              type="button"
              aria-label="Lock Session"
              class="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-slate-400 hover:text-amber-700 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all cursor-pointer flex items-center justify-center group"
              title="Lock Session (25-min auto-lock active)">
              <span class="material-symbols-outlined text-[20px] group-hover:text-amber-600 transition-colors" aria-hidden="true">lock</span>
            </button>

            <!-- User Profile & Dropdown -->
            <div class="relative">
              <button
                type="button"
                (click)="toggleUserDropdown($event)"
                aria-label="Account menu"
                class="flex items-center gap-2 border-l border-slate-100 pl-2 sm:pl-3 cursor-pointer py-1 select-none hover:opacity-90 bg-transparent">
                <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-white font-bold text-xs shadow-sm bg-gradient-to-tr shrink-0"
                     [ngClass]="authStore.currentUser()?.avatarColor || 'from-blue-900 to-blue-600'">
                  {{ userInitials() }}
                </div>
                <div class="hidden lg:block text-left">
                  <p class="text-xs font-bold text-slate-800 leading-tight">
                    {{ authStore.currentUser()?.name || 'Joemar Porbido' }}
                  </p>
                  <p class="text-[10px] text-slate-400 font-medium">
                    {{ authStore.currentUser()?.roleLabel || 'Staff Portal' }}
                  </p>
                </div>
                <span class="material-symbols-outlined text-slate-400 text-[18px]" aria-hidden="true">expand_more</span>
              </button>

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
                    type="button"
                    (click)="goToUsers()"
                    class="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                    <span class="material-symbols-outlined text-[16px] text-slate-400" aria-hidden="true">manage_accounts</span>
                    <span>User Management</span>
                  </button>

                  <button
                    type="button"
                    (click)="lockSession()"
                    class="w-full text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                    <span class="material-symbols-outlined text-[16px] text-amber-600" aria-hidden="true">lock</span>
                    <span>Lock Session</span>
                  </button>

                  <button
                    type="button"
                    (click)="logout()"
                    class="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors cursor-pointer">
                    <span class="material-symbols-outlined text-[16px]" aria-hidden="true">logout</span>
                    <span>Switch User / Sign Out</span>
                  </button>
                </div>
              </div>
            </div>

          </div>
        </header>

        <!-- ── Page Content (Responsive Gutters for Mobile / Tablet / Desktop) ── -->
        <main class="flex-1 w-full min-w-0 px-3 sm:px-4 lg:px-6 py-4 lg:py-6">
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
  location = inject(Location);
  authStore = inject(AuthStore);

  currentUrl = signal<string>(this.router.url);
  isUserDropdownOpen = signal<boolean>(false);
  navigationHistory = signal<string[]>([]);

  isAuthRoute = computed(() => {
    const url = this.currentUrl();
    return url.startsWith('/login') || url.startsWith('/reset-pin');
  });

  parentRouteFallback = computed<string | null>(() => {
    const url = this.currentUrl().split('?')[0];
    if (/^\/trip-overview\/[^/]+\/edit/.test(url)) {
      return url.replace(/\/edit$/, '');
    }
    if (url.startsWith('/trip-overview/')) return '/ongoing-trips';
    if (url.startsWith('/pre-dispatch/')) return '/pre-dispatch';
    if (/^\/billings\/[^/]+/.test(url)) return '/billings';
    if (/^\/reconciliation-workspace\/[^/]+/.test(url)) return '/reconciliation-workspace';
    return null;
  });

  canNavigateBack = computed<boolean>(() => {
    return this.parentRouteFallback() !== null || this.navigationHistory().length > 1;
  });

  activeRouteMeta = computed<{ section: string; title: string }>(() => {
    const url = this.currentUrl().split('?')[0];
    if (url.startsWith('/dashboard')) return { section: 'Main', title: 'Dashboard' };
    if (url.startsWith('/pre-dispatch/post-dispatch')) return { section: 'Pre-Dispatch', title: 'Post-Dispatch Encoding' };
    if (url.startsWith('/pre-dispatch/crew-requests')) return { section: 'Pre-Dispatch', title: 'Crew Floating Requests' };
    if (url.startsWith('/pre-dispatch')) return { section: 'Operations', title: 'Dispatch Hub' };
    if (/^\/trip-overview\/[^/]+\/edit/.test(url)) return { section: 'Trips / Overview', title: 'Edit Trip' };
    if (url.startsWith('/trip-overview/')) return { section: 'Operations / Trips', title: 'Trip Overview' };
    if (url.startsWith('/ongoing-trips')) return { section: 'Operations', title: 'Ongoing Trips' };
    if (url.startsWith('/completed-trips')) return { section: 'Operations', title: 'Completed Trips' };
    if (/^\/billings\/[^/]+/.test(url)) return { section: 'Finance / Billings', title: 'Statement Detail' };
    if (url.startsWith('/billings')) return { section: 'Finance', title: 'Active Billings' };
    if (url.startsWith('/paid-billings')) return { section: 'Finance', title: 'Paid Billings' };
    if (/^\/reconciliation-workspace\/[^/]+/.test(url)) return { section: 'Finance / Reconcile', title: 'Reconciliation Session' };
    if (url.startsWith('/reconciliation')) return { section: 'Finance', title: 'Cargill Reconciliation' };
    if (url.startsWith('/payroll')) return { section: 'Finance', title: 'Driver & Helper Payroll' };
    if (url.startsWith('/fleet')) return { section: 'Management', title: 'Fleet & Crew Registry' };
    if (url.startsWith('/rates')) return { section: 'Management', title: 'Rates & Routes Matrix' };
    if (url.startsWith('/reports')) return { section: 'Management', title: 'Financial & Fleet Reports' };
    if (url.startsWith('/audit')) return { section: 'System', title: 'Audit Logs' };
    if (url.startsWith('/users')) return { section: 'System', title: 'Users & Security' };
    return { section: 'Porbido TMS', title: 'Operations Portal' };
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
        const nextUrl: string = event.urlAfterRedirects || event.url;
        this.currentUrl.set(nextUrl);
        this.isUserDropdownOpen.set(false);

        if (!nextUrl.startsWith('/login') && !nextUrl.startsWith('/reset-pin')) {
          this.navigationHistory.update(hist => {
            if (hist[hist.length - 1] === nextUrl) return hist;
            const next = [...hist, nextUrl];
            return next.length > 25 ? next.slice(next.length - 25) : next;
          });
        }
      });
  }

  navigateBack() {
    const hist = this.navigationHistory();
    if (hist.length > 1) {
      const prevUrl = hist[hist.length - 2];
      this.navigationHistory.set(hist.slice(0, hist.length - 2));
      this.router.navigateByUrl(prevUrl);
      return;
    }
    const fallback = this.parentRouteFallback();
    if (fallback) {
      this.router.navigateByUrl(fallback);
    } else {
      this.location.back();
    }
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
    this.navigationHistory.set([]);
    this.authStore.logout();
    this.router.navigate(['/login']);
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.isUserDropdownOpen.set(false);
  }
}
