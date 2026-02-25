import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { catchError, map, of, switchMap } from "rxjs";
import { AuthService } from "./auth.service";

export const AuthGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const loginRoute = () => router.createUrlTree(["/login"]);

  if (auth.isAuthenticated()) {
    if (auth.user()) {
      return true;
    }

    return auth.fetchMe().pipe(
      map(() => true),
      catchError(() => of(loginRoute()))
    );
  }

  return auth.refreshToken().pipe(
    switchMap(() => auth.fetchMe()),
    map(() => true),
    catchError(() => of(loginRoute()))
  );
};
