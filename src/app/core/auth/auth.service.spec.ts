/// <reference types="jasmine" />
import { fakeAsync, TestBed, tick } from "@angular/core/testing";
import { of, Subject, throwError } from "rxjs";
import { AuthService } from "./auth.service";
import { ApiService } from "../api/api.service";
import { TokenStorageService } from "./token-storage.service";

class MockApiService {
  initCsrf = jasmine.createSpy().and.returnValue(of({ ok: true }));
  login = jasmine.createSpy().and.returnValue(of({ token: { accessToken: "a", refreshToken: "r" }, user: { id: "1" } }));
  register = jasmine.createSpy().and.returnValue(of({ token: { accessToken: "a", refreshToken: "r" }, user: { id: "1" } }));
  logout = jasmine.createSpy().and.returnValue(of(null));
  refresh = jasmine.createSpy().and.returnValue(of({ accessToken: "a", refreshToken: "r", tokenType: "Bearer", expiresInSeconds: 3600 }));
  me = jasmine.createSpy().and.returnValue(of({ user: { id: "1", role: "user" } }));
  requestPasswordReset = jasmine.createSpy().and.returnValue(of({ ok: true }));
  confirmPasswordReset = jasmine.createSpy().and.returnValue(of({ ok: true }));
}

class MockTokenStorageService {
  setTokens = jasmine.createSpy();
  clear = jasmine.createSpy();
  getAccessToken = jasmine.createSpy().and.returnValue("token");
  getRefreshToken = jasmine.createSpy().and.returnValue("refresh");
}

describe("AuthService", () => {
  beforeEach(() => {
    document.cookie = "pc_csrf=test-token; Path=/; SameSite=Lax";
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: ApiService, useClass: MockApiService },
        { provide: TokenStorageService, useClass: MockTokenStorageService }
      ]
    });
  });

  afterEach(() => {
    document.cookie = "pc_csrf=; Path=/; Max-Age=0; SameSite=Lax";
  });

  it("login persists tokens and fetches me", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service.login({ email: "user@example.com", password: "secret" }).subscribe();
    tick();

    expect(api.initCsrf).toHaveBeenCalled();
    expect(api.login).toHaveBeenCalled();
    expect(tokens.setTokens).toHaveBeenCalled();
    expect(api.me).toHaveBeenCalled();
  }));

  it("login without token stores a local user without fetching me", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    api.login.and.returnValue(of({ user: { id: "local-only" } }));

    service.login({ email: "user@example.com", password: "secret" }).subscribe();
    tick();

    expect(tokens.setTokens).toHaveBeenCalledWith(undefined);
    expect(service.isAuthenticated()).toBeFalse();
    expect(service.user()).toEqual(jasmine.objectContaining({ id: "local-only" }));
    expect(api.me).not.toHaveBeenCalled();
  }));

  it("refresh token persists tokens", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service.refreshToken().subscribe();
    tick();

    expect(api.initCsrf).toHaveBeenCalled();
    expect(api.refresh).toHaveBeenCalled();
    expect(tokens.setTokens).toHaveBeenCalled();
  }));

  it("refresh token clears access state when the response has no access token", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    api.refresh.and.returnValue(of({ accessToken: "", refreshToken: "r", tokenType: "Bearer", expiresInSeconds: 3600 }));

    service.refreshToken().subscribe();
    tick();

    expect(service.isAuthenticated()).toBeFalse();
  }));

  it("register persists tokens and refreshes current user", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service
      .register({ email: "user@example.com", password: "secret", displayName: "User Example" })
      .subscribe();
    tick();

    expect(api.initCsrf).toHaveBeenCalled();
    expect(api.register).toHaveBeenCalled();
    expect(tokens.setTokens).toHaveBeenCalled();
    expect(api.me).toHaveBeenCalled();
  }));

  it("logout without remote call clears local session immediately", () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service.logout(false);

    expect(api.initCsrf).not.toHaveBeenCalled();
    expect(api.logout).not.toHaveBeenCalled();
    expect(tokens.clear).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBeFalse();
  });

  it("logout with remote call clears local session after api call", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service.logout();
    tick();

    expect(api.initCsrf).toHaveBeenCalled();
    expect(api.logout).toHaveBeenCalled();
    expect(tokens.clear).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBeFalse();
  }));

  it("logout with remote call still clears local session when api logout fails", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    api.logout.and.returnValue(throwError(() => new Error("logout failed")));

    service.logout();
    tick();

    expect(api.logout).toHaveBeenCalled();
    expect(tokens.clear).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBeFalse();
  }));

  it("returns null when a requested cookie is missing", () => {
    const service = TestBed.inject(AuthService);
    const readCookie = (service as unknown as { readCookie(name: string): string | null }).readCookie.bind(service);

    document.cookie = "other_cookie=value; Path=/; SameSite=Lax";

    expect(readCookie("missing_cookie")).toBeNull();
  });

  it("uses a raw csrf cookie value when decoding fails", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    document.cookie = "pc_csrf=%E0%A4%A; Path=/; SameSite=Lax";

    service.login({ email: "user@example.com", password: "secret" }).subscribe();
    tick();

    expect(api.login).toHaveBeenCalled();
  }));

  it("initFromStorage restores session from existing access token", async () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    await service.initFromStorage();

    expect(api.me).toHaveBeenCalledTimes(1);
  });

  it("exposes initial auth state and denies roles or features without a user", () => {
    const service = TestBed.inject(AuthService);

    expect(service.user()).toBeNull();
    expect(service.getAccessToken()).toBe("token");
    expect(service.isAuthenticated()).toBeTrue();
    expect(service.hasAdminRole()).toBeFalse();
    expect(service.hasFeature("drive")).toBeFalse();
  });

  it("initFromStorage returns immediately when a user is already loaded", async () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    service.fetchMe().subscribe();
    expect(service.user()).toEqual(jasmine.objectContaining({ id: "1" }));
    api.me.calls.reset();

    await service.initFromStorage();

    expect(api.me).not.toHaveBeenCalled();
  });

  it("initFromStorage shares an in-flight restore", async () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const me$ = new Subject<{ user: { id: string; role: string } }>();

    api.me.and.returnValue(me$);
    const first = service.initFromStorage();
    const second = service.initFromStorage();

    me$.next({ user: { id: "1", role: "user" } });
    me$.complete();

    await Promise.all([first, second]);

    expect(api.me).toHaveBeenCalledTimes(1);
  });

  it("initFromStorage refreshes and fetches the user when the stored access token fails", async () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    api.me.and.returnValues(
      throwError(() => new Error("expired access token")),
      of({ user: { id: "2", role: "user" } })
    );

    await service.initFromStorage();

    expect(api.refresh).toHaveBeenCalled();
    expect(tokens.setTokens).toHaveBeenCalledWith(jasmine.objectContaining({ accessToken: "a" }));
    expect(service.user()).toEqual(jasmine.objectContaining({ id: "2" }));
  });

  it("initFromStorage clears the local session when token and refresh restore fail", async () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    api.me.and.returnValue(throwError(() => new Error("expired access token")));
    api.refresh.and.returnValue(throwError(() => new Error("refresh failed")));

    await service.initFromStorage();

    expect(tokens.clear).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBeFalse();
    expect(service.user()).toBeNull();
  });

  it("hasAdminRole returns true for admin role and roles array", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    api.me.and.returnValue(of({ user: { id: "1", role: "member", roles: ["viewer", "Admin"] } }));

    service.fetchMe().subscribe();
    tick();

    expect(service.hasAdminRole()).toBeTrue();
  }));

  it("hasAdminRole falls back to the role field when roles are empty", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    api.me.and.returnValue(of({ user: { id: "1", role: "SuperAdmin", roles: undefined } }));

    service.fetchMe().subscribe();
    tick();

    expect(service.hasAdminRole()).toBeTrue();
  }));

  it("hasFeature returns explicit flag when present", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    api.me.and.returnValue(of({ user: { id: "1", role: "user", featureFlags: { notes: false, drive: true } } }));

    service.fetchMe().subscribe();
    tick();

    expect(service.hasFeature("notes")).toBeFalse();
    expect(service.hasFeature("drive")).toBeTrue();
  }));

  it("hasFeature falls back to default flags when none are provided", fakeAsync(() => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    api.me.and.returnValue(of({ user: { id: "1", role: "user" } }));

    service.fetchMe().subscribe();
    tick();

    expect(service.hasFeature("calendar")).toBeTrue();
  }));

  it("delegates password reset requests to api service", () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;

    service.requestPasswordReset("user@example.com").subscribe();
    service.resetPasswordWithToken("token-1", "new-secret").subscribe();
    service.resetPasswordWithCode("user@example.com", "123456", "new-secret").subscribe();

    expect(api.requestPasswordReset).toHaveBeenCalledWith("user@example.com");
    expect(api.confirmPasswordReset).toHaveBeenCalledWith({ token: "token-1", newPassword: "new-secret" });
    expect(api.confirmPasswordReset).toHaveBeenCalledWith({
      email: "user@example.com",
      code: "123456",
      newPassword: "new-secret"
    });
  });
});
