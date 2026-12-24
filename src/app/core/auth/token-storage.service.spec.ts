/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { TokenStorageService } from "./token-storage.service";

describe("TokenStorageService", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TokenStorageService]
    });
  });

  it("stores and returns the access token", () => {
    const service = TestBed.inject(TokenStorageService);

    service.setTokens({
      accessToken: "access-token",
      refreshToken: "refresh-token",
      tokenType: "Bearer",
      expiresInSeconds: 3600
    });

    expect(service.getAccessToken()).toBe("access-token");
  });

  it("clears the stored access token", () => {
    const service = TestBed.inject(TokenStorageService);

    service.setTokens({
      accessToken: "access-token",
      refreshToken: "refresh-token",
      tokenType: "Bearer",
      expiresInSeconds: 3600
    });
    service.clear();

    expect(service.getAccessToken()).toBeNull();
  });

  it("stores null when the access token is empty", () => {
    const service = TestBed.inject(TokenStorageService);

    service.setTokens({
      accessToken: "",
      refreshToken: "refresh-token",
      tokenType: "Bearer",
      expiresInSeconds: 3600
    });

    expect(service.getAccessToken()).toBeNull();
  });
});
