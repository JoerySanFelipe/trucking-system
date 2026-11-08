import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthStore } from '../application/stores/auth.store';

export const permissionGuard: CanActivateFn = (route, state) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  const targetUrl = state.url;

  // 1. Public Routes: Always allowed without login
  if (targetUrl.startsWith('/login') || targetUrl.startsWith('/reset-pin')) {
    return true;
  }

  // 2. Authentication Check: Must have an active user session
  const currentUser = authStore.currentUser();
  if (!currentUser) {
    router.navigate(['/login'], { queryParams: { returnUrl: targetUrl } });
    return false;
  }

  // 3. Permission Check: Verify if user's account has permission for this module
  if (authStore.hasPermission(targetUrl)) {
    return true;
  }

  // 4. Unauthorized Access: Block navigation & trigger enterprise warning modal
  authStore.triggerUnauthorized(targetUrl);

  // If this was a direct browser address-bar URL entry on initial load (empty router history), redirect to an allowed page
  const currentNav = router.getCurrentNavigation();
  if (!currentNav || currentNav.previousNavigation === null) {
    // Navigate to user's first allowed page or default fallback
    const allowed = currentUser.allowedRoutes || [];
    if (allowed.includes('dashboard')) {
      router.navigate(['/dashboard']);
    } else if (allowed.length > 0) {
      router.navigate(['/' + allowed[0]]);
    } else {
      router.navigate(['/login']);
    }
  }

  return false;
};

