/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { HttpClientTestingModule, HttpTestingController } from "@angular/common/http/testing";
import { AppConfigService } from "./app-config.service";

describe("AppConfigService", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AppConfigService]
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it("loads config and normalizes localhost apiUrl and boolean defaults", async () => {
    const service = TestBed.inject(AppConfigService);
    const http = TestBed.inject(HttpTestingController);

    const loadPromise = service.load();
    const req = http.expectOne((request) => request.url === "/assets/app-config.json" && request.params.has("v"));
    req.flush({
      apiUrl: "http://api.example.test",
      ftpEnabled: "wrong",
      loginOtpEnabled: "wrong",
      passwordManagerEnabled: "wrong",
      passwordManagerUrl: "   "
    });

    await loadPromise;

    expect(service.apiUrl).toBe("");
    expect(service.ftpEnabled).toBeTrue();
    expect(service.loginOtpEnabled).toBeFalse();
    expect(service.passwordManagerEnabled).toBeTrue();
  });

  it("returns loaded feature flags and configured password manager url", async () => {
    const service = TestBed.inject(AppConfigService);
    const http = TestBed.inject(HttpTestingController);

    const loadPromise = service.load();
    const req = http.expectOne((request) => request.url === "/assets/app-config.json" && request.params.has("v"));
    req.flush({
      apiUrl: "http://api.example.test",
      googleMapsApiKey: "maps-key",
      ftpEnabled: false,
      loginOtpEnabled: true,
      passwordManagerEnabled: false,
      passwordManagerUrl: "https://vault.example.test"
    });

    await loadPromise;

    expect(service.googleMapsApiKey).toBe("maps-key");
    expect(service.ftpEnabled).toBeFalse();
    expect(service.loginOtpEnabled).toBeTrue();
    expect(service.passwordManagerEnabled).toBeFalse();
    expect(service.passwordManagerUrl).toBe("https://vault.example.test");
  });

  it("derives the localhost password manager url when none is configured", () => {
    const service = TestBed.inject(AppConfigService);

    expect(service.passwordManagerUrl).toBe("http://localhost:8222");
  });
});
