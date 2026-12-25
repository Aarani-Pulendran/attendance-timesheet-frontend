import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router,
} from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { Auth } from '../services/auth';

export const managerGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  return auth.getCurrentUser().pipe(
    map((user) => {
      if (user.role === 'MANAGER') {
        return true;
      }

      return router.createUrlTree(['/dashboard']);
    }),
    catchError(() =>
      of(router.createUrlTree(['/login'])),
    ),
  );
};