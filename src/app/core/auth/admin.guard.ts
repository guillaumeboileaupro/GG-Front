import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { catchError, map, of, switchMap } from "rxjs";
import { AuthService } from "./auth.service";

export const AdminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const loginRoute = () => router.createUrlTree(["/login"]);
  const dashboardRoute = () => router.createUrlTree(["/dashboard"]);
  const resolveAdminAccess = () => (auth.hasAdminRole() ? true : dashboardRoute());

  if (auth.user()) {
    return resolveAdminAccess();
  }

  if (auth.isAuthenticated()) {
    return auth.fetchMe().pipe(
      map(() => resolveAdminAccess()),
      catchError(() => of(loginRoute()))
    );
  }

  return auth.refreshToken().pipe(
    switchMap(() => auth.fetchMe()),
    map(() => resolveAdminAccess()),
    catchError(() => of(loginRoute()))
  );
};
