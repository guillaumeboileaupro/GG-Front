import { HttpErrorResponse, HttpHandlerFn, HttpHeaders, HttpRequest, HttpResponse } from "@angular/common/http";
import { TestBed } from "@angular/core/testing";
import { Router } from "@angular/router";
import { firstValueFrom, of, throwError } from "rxjs";
import { AuthService } from "./auth.service";
import { authInterceptor } from "./auth.interceptor";

class MockAuthService {
  getAccessToken = jasmine.createSpy().and.returnValue("access-token");
  refreshToken = jasmine.createSpy().and.returnValue(of({ accessToken: "fresh-token", refreshToken: "refresh-token" }));
  logout = jasmine.createSpy();
}

class MockRouter {
  navigateByUrl = jasmine.createSpy().and.returnValue(Promise.resolve(true));
}

describe("authInterceptor", () => {
  beforeEach(() => {
    document.cookie = "pc_csrf=test-cookie; Path=/; SameSite=Lax";
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useClass: MockAuthService },
        { provide: Router, useClass: MockRouter }
      ]
    });
  });

  afterEach(async () => {
    document.cookie = "pc_csrf=; Path=/; Max-Age=0; SameSite=Lax";
    await Promise.resolve();
  });

  it("adds auth and csrf headers to protected mutating requests", async () => {
    const next: HttpHandlerFn = (request) => {
      expect(request.headers.get("Authorization")).toBe("Bearer access-token");
      expect(request.headers.get("x-xsrf-token")).toBe("test-cookie");
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("POST", "/api/files", null),
      next
    )));
  });

  it("does not add auth header to public auth requests", async () => {
    const next: HttpHandlerFn = (request) => {
      expect(request.headers.has("Authorization")).toBeFalse();
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("POST", "/auth/login", null),
      next
    )));
  });

  it("preserves safe requests without csrf header", async () => {
    const next: HttpHandlerFn = (request) => {
      expect(request.headers.get("Authorization")).toBe("Bearer access-token");
      expect(request.headers.has("x-xsrf-token")).toBeFalse();
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("GET", "/api/files"),
      next
    )));
  });

  it("refreshes once and retries a protected request after a 401", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    let callCount = 0;

    auth.getAccessToken.and.returnValues("access-token", "fresh-token");

    const next: HttpHandlerFn = (request) => {
      callCount += 1;
      if (callCount === 1) {
        expect(request.headers.get("Authorization")).toBe("Bearer access-token");
        return throwError(() => new HttpErrorResponse({ status: 401 }));
      }

      expect(request.headers.get("Authorization")).toBe("Bearer fresh-token");
      return of(new HttpResponse({ status: 200, body: { ok: true } }));
    };

    const response = await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("GET", "/api/secure"),
      next
    )));

    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(callCount).toBe(2);
    expect(response).toEqual(jasmine.any(HttpResponse));
  });

  it("propagates public auth 401 errors without trying to refresh", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));

    await expectAsync(firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("POST", "/auth/login", null),
      next
    )))).toBeRejected();

    expect(auth.refreshToken).not.toHaveBeenCalled();
  });

  it("logs out and redirects to login when refresh fails", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router) as unknown as MockRouter;

    auth.refreshToken.and.returnValue(throwError(() => new Error("refresh failed")));

    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));

    await expectAsync(firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("GET", "/api/secure"),
      next
    )))).toBeRejected();

    expect(auth.logout).toHaveBeenCalledWith(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith("/login");
  });

  it("does not overwrite an existing csrf header", async () => {
    const next: HttpHandlerFn = (request) => {
      expect(request.headers.get("x-xsrf-token")).toBe("preset");
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("POST", "/api/files", null, {
        headers: new HttpHeaders({ "x-xsrf-token": "preset" })
      }),
      next
    )));
  });

  it("keeps mutating requests without csrf header when the cookie is absent", async () => {
    document.cookie = "pc_csrf=; Path=/; Max-Age=0; SameSite=Lax";

    const next: HttpHandlerFn = (request) => {
      expect(request.headers.get("Authorization")).toBe("Bearer access-token");
      expect(request.headers.has("x-xsrf-token")).toBeFalse();
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("POST", "/api/files", null),
      next
    )));
  });

  it("retries with the refreshed token payload when auth state has not updated yet", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    let callCount = 0;

    auth.getAccessToken.and.returnValues("access-token", null);

    const next: HttpHandlerFn = (request) => {
      callCount += 1;
      if (callCount === 1) {
        return throwError(() => new HttpErrorResponse({ status: 401 }));
      }

      expect(request.headers.get("Authorization")).toBe("Bearer fresh-token");
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("GET", "/api/secure"),
      next
    )));

    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(callCount).toBe(2);
  });

  it("logs out when refresh succeeds without an access token", async () => {
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router) as unknown as MockRouter;

    auth.getAccessToken.and.returnValues("access-token", null);
    auth.refreshToken.and.returnValue(of({ accessToken: "", refreshToken: "refresh-token" }));

    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));

    await expectAsync(firstValueFrom(TestBed.runInInjectionContext(() => authInterceptor(
      new HttpRequest("GET", "/api/secure"),
      next
    )))).toBeRejected();

    expect(auth.logout).toHaveBeenCalledWith(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith("/login");
  });
});
