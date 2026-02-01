import { HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { inject } from "@angular/core";
import { BehaviorSubject, catchError, filter, finalize, switchMap, take, throwError } from "rxjs";
import { AuthService } from "./auth.service";
import { TokenStorageService } from "./token-storage.service";

let isRefreshing = false;
const refreshSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const tokens = inject(TokenStorageService);
  const auth = inject(AuthService);
  const token = tokens.getAccessToken();
  const refreshToken = tokens.getRefreshToken();
  const isAuthRequest =
    req.url.includes("/auth/login") || req.url.includes("/auth/register") || req.url.includes("/auth/refresh");
  const authReq = token && !isAuthRequest ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  if (!token && refreshToken && !isAuthRequest) {
    return auth.refreshToken(refreshToken).pipe(
      switchMap((resp) => {
        tokens.setTokens(resp);
        const cloned = req.clone({ setHeaders: { Authorization: `Bearer ${resp.accessToken}` } });
        return next(cloned);
      }),
      catchError((error: HttpErrorResponse) => {
        return throwError(() => error);
      })
    );
  }

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isAuthRequest) {
        return handle401(authReq, next, auth, tokens);
      }
      return throwError(() => error);
    })
  );
};

function handle401(request: HttpRequest<unknown>, next: HttpHandlerFn, auth: AuthService, tokens: TokenStorageService) {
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
        // Keep local session; let the caller decide how to recover.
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
