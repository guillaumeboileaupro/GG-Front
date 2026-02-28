import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { catchError, map, of } from "rxjs";
import { AuthService } from "./auth.service";

export const AuthGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const loginRoute = () => router.createUrlTree(["/login"]);

  // No in-memory access token: redirect immediately to login.
  // This avoids refresh/401 noise when a protected page is opened directly.
  if (!auth.isAuthenticated()) {
    return loginRoute();
  }

  if (auth.user()) {
    return true;
  }

  return auth.fetchMe().pipe(
    map(() => true),
    catchError(() => of(loginRoute()))
  );
};
