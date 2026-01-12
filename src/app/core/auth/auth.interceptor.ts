import { HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { BehaviorSubject, catchError, filter, finalize, switchMap, take, throwError } from "rxjs";
import { AuthService } from "./auth.service";
import { TokenStorageService } from "./token-storage.service";

let isRefreshing = false;
const refreshSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<any>, next: HttpHandlerFn) => {
  const tokens = inject(TokenStorageService);
  const auth = inject(AuthService);
  const router = inject(Router);

  const token = tokens.getAccessToken();
  const authReq = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401) {
        return handle401(authReq, next, auth, tokens, router);
      }
      return throwError(() => error);
    })
  );
};

function handle401(
  request: HttpRequest<any>,
  next: HttpHandlerFn,
  auth: AuthService,
  tokens: TokenStorageService,
  router: Router
) {
  if (!isRefreshing) {
    isRefreshing = true;
    refreshSubject.next(null);

    return auth.refreshToken(tokens.getRefreshToken()).pipe(
      switchMap((resp) => {
        tokens.setTokens(resp);
        refreshSubject.next(resp.accessToken);
        const cloned = request.clone({
          setHeaders: { Authorization: `Bearer ${resp.accessToken}` }
        });
        return next(cloned);
      }),
      catchError((err) => {
        auth.logout();
        router.navigateByUrl("/login");
        return throwError(() => err);
      }),
      finalize(() => {
        isRefreshing = false;
      })
    );
  }

  return refreshSubject.pipe(
    filter((token) => token !== null),
    take(1),
    switchMap((token) => {
      const cloned = request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
      return next(cloned);
    })
  );
}
