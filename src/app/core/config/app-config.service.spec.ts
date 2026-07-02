/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { HttpClientTestingModule, HttpTestingController } from "@angular/common/http/testing";
import { AppConfigService } from "./app-config.service";

describe("AppConfigService", () => {
  type TestLocation = Pick<Location, "hostname" | "protocol">;
  type AppConfigServiceInternals = {
    cfg: {
      apiUrl: string;
      googleMapsApiKey?: string;
      passwordManagerUrl?: string;
    };
    runtimeLocation: () => TestLocation | null;
  };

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

  it("keeps configured api url and default map key outside localhost", () => {
    const service = TestBed.inject(AppConfigService);
    const internals = service as unknown as AppConfigServiceInternals;

    spyOn(internals, "runtimeLocation").and.returnValue({ hostname: "app.example.test", protocol: "https:" });
    internals.cfg.apiUrl = "https://api.example.test";
    internals.cfg.googleMapsApiKey = undefined;

    expect(service.apiUrl).toBe("https://api.example.test");
    expect(service.googleMapsApiKey).toBe("");
  });

  it("derives password manager urls from runtime hostnames", () => {
    const service = TestBed.inject(AppConfigService);
    const internals = service as unknown as AppConfigServiceInternals;
    const runtimeLocation = spyOn(internals, "runtimeLocation");

    internals.cfg.passwordManagerUrl = "";

    runtimeLocation.and.returnValue({ hostname: "127.0.0.1", protocol: "http:" });
    expect(service.passwordManagerUrl).toBe("http://127.0.0.1:8222");

    runtimeLocation.and.returnValue({ hostname: "192.168.1.10", protocol: "http:" });
    expect(service.passwordManagerUrl).toBe("http://192.168.1.10:8222");

    runtimeLocation.and.returnValue({ hostname: "cloud.example.com", protocol: "https:" });
    expect(service.passwordManagerUrl).toBe("https://vault.example.com");

    runtimeLocation.and.returnValue({ hostname: "example.com", protocol: "http:" });
    expect(service.passwordManagerUrl).toBe("http://vault.example.com");
  });

  it("falls back to localhost vault url when runtime location is unavailable", () => {
    const service = TestBed.inject(AppConfigService);
    const internals = service as unknown as AppConfigServiceInternals;

    spyOn(internals, "runtimeLocation").and.returnValue(null);
    internals.cfg.passwordManagerUrl = "";

    expect(service.passwordManagerUrl).toBe("http://localhost:8222");
  });
});
