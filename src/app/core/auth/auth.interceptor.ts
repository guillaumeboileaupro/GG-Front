import { HttpContextToken, HttpErrorResponse, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { AuthTokenDto } from "personal-cloud-shared";
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from "rxjs";
import { AuthService } from "./auth.service";

const RETRY_DONE = new HttpContextToken<boolean>(() => false);

let refreshInFlight$: Observable<AuthTokenDto> | null = null;
let loginRedirectInProgress = false;

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const accessToken = auth.getAccessToken();
  const isPublicAuthRequest =
    req.url.includes("/auth/login") ||
    req.url.includes("/auth/register") ||
    req.url.includes("/auth/forgot/") ||
    req.url.includes("/auth/refresh");
  const isRefreshRequest = req.url.includes("/auth/refresh");
  const requestWithAuth = accessToken && !isPublicAuthRequest ? withAuthHeader(req, accessToken) : req;
  const requestWithSecurity = withCsrfHeaderIfNeeded(requestWithAuth);

  return next(requestWithSecurity).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401 || isPublicAuthRequest || isRefreshRequest || requestWithSecurity.context.get(RETRY_DONE)) {
        return throwError(() => error);
      }

      return getRefreshSingleFlight(auth, router).pipe(
        switchMap((tokens) => {
          const freshAccessToken = auth.getAccessToken() || tokens.accessToken;
          if (!freshAccessToken) {
            triggerSessionReset(auth, router);
            return throwError(() => error);
          }

          // Mark request as already retried to prevent infinite 401-refresh loops.
          const retried = withCsrfHeaderIfNeeded(withAuthHeader(
            requestWithSecurity.clone({ context: requestWithSecurity.context.set(RETRY_DONE, true) }),
            freshAccessToken
          ));
          return next(retried);
        })
      );
    })
  );
};

function getRefreshSingleFlight(auth: AuthService, router: Router): Observable<AuthTokenDto> {
  if (refreshInFlight$) {
    return refreshInFlight$;
  }

  const refreshToken = auth.getRefreshToken();
  if (!refreshToken) {
    triggerSessionReset(auth, router);
    return throwError(() => new Error("Missing refresh token"));
  }

  // Single-flight: one refresh request is shared by all waiting 401 requests.
  refreshInFlight$ = auth.refreshToken(refreshToken).pipe(
    catchError((err) => {
      triggerSessionReset(auth, router);
      return throwError(() => err);
    }),
    finalize(() => {
      refreshInFlight$ = null;
    }),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  return refreshInFlight$;
}

function withAuthHeader(request: HttpRequest<unknown>, accessToken: string): HttpRequest<unknown> {
  return request.clone({
    setHeaders: { Authorization: `Bearer ${accessToken}` }
  });
}

function withCsrfHeaderIfNeeded(request: HttpRequest<unknown>): HttpRequest<unknown> {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return request;
  }
  if (request.headers.has("x-xsrf-token")) {
    return request;
  }
  const token = readCookie("pc_csrf");
  if (!token) {
    return request;
  }
  return request.clone({
    setHeaders: {
      "x-xsrf-token": token
    }
  });
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) {
    return null;
  }
  const entries = document.cookie.split(";");
  for (const rawEntry of entries) {
    const [rawName, ...rawValueParts] = rawEntry.trim().split("=");
    if (rawName !== name) continue;
    const rawValue = rawValueParts.join("=");
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue || null;
    }
  }
  return null;
}

function triggerSessionReset(auth: AuthService, router: Router) {
  auth.logout();
  if (loginRedirectInProgress) return;
  loginRedirectInProgress = true;
  router.navigateByUrl("/login").finally(() => {
    loginRedirectInProgress = false;
  });
}
