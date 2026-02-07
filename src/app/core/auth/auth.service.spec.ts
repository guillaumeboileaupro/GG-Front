/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { of } from "rxjs";
import { AuthService } from "./auth.service";
import { ApiService } from "../api/api.service";
import { TokenStorageService } from "./token-storage.service";

class MockApiService {
  login = jasmine.createSpy().and.returnValue(of({ token: { accessToken: "a", refreshToken: "r" }, user: { id: "1" } }));
  register = jasmine.createSpy().and.returnValue(of({ token: { accessToken: "a", refreshToken: "r" }, user: { id: "1" } }));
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
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: ApiService, useClass: MockApiService },
        { provide: TokenStorageService, useClass: MockTokenStorageService }
      ]
    });
  });

  it("login persists tokens and fetches me", () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service.login({ email: "user@example.com", password: "secret" }).subscribe();

    expect(api.login).toHaveBeenCalled();
    expect(tokens.setTokens).toHaveBeenCalled();
    expect(api.me).toHaveBeenCalled();
  });

  it("refresh token persists tokens", () => {
    const service = TestBed.inject(AuthService);
    const api = TestBed.inject(ApiService) as unknown as MockApiService;
    const tokens = TestBed.inject(TokenStorageService) as unknown as MockTokenStorageService;

    service.refreshToken("refresh").subscribe();

    expect(api.refresh).toHaveBeenCalled();
    expect(tokens.setTokens).toHaveBeenCalled();
  });
});
