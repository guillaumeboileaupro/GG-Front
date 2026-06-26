/// <reference types="jasmine" />
import { HttpErrorResponse } from "@angular/common/http";
import { HttpClientTestingModule, HttpTestingController } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { AppConfigService } from "../config/app-config.service";
import { I18nService } from "../utils/i18n.service";
import { ApiService } from "./api.service";

describe("ApiService", () => {
  let service: ApiService;
  let http: HttpTestingController;
  let cfg: { apiUrl: string };
  let i18n: { t: jasmine.Spy<(key: string) => string> };

  beforeEach(() => {
    cfg = { apiUrl: "" };
    i18n = {
      t: jasmine.createSpy("t").and.callFake((key: string) => `translated:${key}`)
    };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        ApiService,
        { provide: AppConfigService, useValue: cfg },
        { provide: I18nService, useValue: i18n }
      ]
    });

    service = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it("builds API, monitoring and Google auth URLs with local proxy rules", () => {
    cfg.apiUrl = "https://api.example.test";

    spyOn<any>(service, "forceProxyInLocal").and.returnValue(false);
    expect((service as any).url("/auth/me")).toBe("https://api.example.test/auth/me");
    expect((service as any).monitoringUrl("/monitoring/summary")).toBe("https://api.example.test/monitoring/summary");
    expect((service as any).googleAuthUrl("/auth/google/start")).toBe("/api/auth/google/start");

    (service as any).forceProxyInLocal.and.returnValue(true);
    expect((service as any).url("/auth/me")).toBe("/auth/me");
    expect((service as any).monitoringUrl("/monitoring/summary")).toBe("/api/monitoring/summary");
  });

  it("normalizes refresh responses and sends auth requests with credentials", async () => {
    const loginPromise = firstValueFrom(service.login({ email: "user@example.com", password: "secret" } as any));
    const loginReq = http.expectOne("/auth/login");
    expect(loginReq.request.method).toBe("POST");
    expect(loginReq.request.withCredentials).toBeTrue();
    loginReq.flush({ token: { accessToken: "a" }, user: { id: "1" } });
    await expectAsync(loginPromise).toBeResolved();

    const refreshPromise = firstValueFrom(service.refresh());
    const refreshReq = http.expectOne("/auth/refresh");
    refreshReq.flush({
      token: {
        accessToken: "new-access",
        refreshToken: "new-refresh",
        tokenType: "Bearer",
        expiresInSeconds: 3600
      }
    });
    await expectAsync(refreshPromise).toBeResolvedTo(
      jasmine.objectContaining({ accessToken: "new-access", refreshToken: "new-refresh" })
    );

    const refreshDirectPromise = firstValueFrom(service.refresh());
    http.expectOne("/auth/refresh").flush({
      accessToken: "direct-access",
      refreshToken: "direct-refresh",
      tokenType: "Bearer",
      expiresInSeconds: 1200
    });
    await expectAsync(refreshDirectPromise).toBeResolvedTo(
      jasmine.objectContaining({ accessToken: "direct-access", refreshToken: "direct-refresh" })
    );
  });

  it("builds file and storage query parameters correctly", async () => {
    const listPromise = firstValueFrom(service.listUserFiles("docs/report"));
    const listReq = http.expectOne((req) => req.url === "/files" && req.params.get("path") === "docs/report");
    expect(listReq.request.method).toBe("GET");
    listReq.flush({ path: "docs/report", items: [] });
    await expectAsync(listPromise).toBeResolved();

    const storageListPromise = firstValueFrom(service.listStorageEntries("disk1", "albums/2025"));
    const storageReq = http.expectOne(
      (req) => req.url === "/storage/tree" && req.params.get("diskId") === "disk1" && req.params.get("path") === "albums/2025"
    );
    expect(storageReq.request.method).toBe("GET");
    storageReq.flush({ diskId: "disk1", path: "albums/2025", items: [] });
    await expectAsync(storageListPromise).toBeResolved();

    expect(service.storageFileUrl("disk1", "albums/photo.jpg")).toBe("/storage/file?diskId=disk1&path=albums/photo.jpg");
    expect(service.storageFileUrl("disk1", "albums/photo.jpg", true)).toBe(
      "/storage/file?diskId=disk1&path=albums/photo.jpg&download=1"
    );
    expect(service.storageDownloadUrl("disk1", "albums/photo.jpg")).toBe("/storage/download?diskId=disk1&path=albums/photo.jpg");
  });

  it("serializes upload and admin filter requests predictably", async () => {
    const userFile = new File(["hello"], "note.txt", { type: "text/plain" });
    const uploadEvents: unknown[] = [];
    service.uploadUserFile(userFile, "docs").subscribe((event) => uploadEvents.push(event));
    const uploadReq = http.expectOne("/files/upload");
    expect(uploadReq.request.method).toBe("POST");
    expect(uploadReq.request.reportProgress).toBeTrue();
    expect(uploadReq.request.body.get("file")).toBe(userFile);
    expect(uploadReq.request.body.get("path")).toBe("docs");
    uploadReq.flush({ ok: true, path: "docs/note.txt" });
    expect(uploadEvents.length).toBeGreaterThan(0);

    const storageFile = new File(["photo"], "photo.jpg", { type: "image/jpeg" }) as File & {
      webkitRelativePath?: string;
    };
    Object.defineProperty(storageFile, "webkitRelativePath", {
      value: "nested/photo.jpg"
    });
    const storageUploadEvents: unknown[] = [];
    service.uploadStorageFiles("disk1", [storageFile], "albums").subscribe((event) => storageUploadEvents.push(event));
    const storageUploadReq = http.expectOne("/storage/upload");
    expect(storageUploadReq.request.body.get("diskId")).toBe("disk1");
    expect(storageUploadReq.request.body.get("path")).toBe("albums");
    const uploaded = storageUploadReq.request.body.getAll("files");
    expect(uploaded?.length).toBe(1);
    storageUploadReq.flush({ ok: true, uploaded: [] });
    expect(storageUploadEvents.length).toBeGreaterThan(0);

    const logsPromise = firstValueFrom(
      service.listAdminMakeLogs({ limit: 25, status: "success", target: "  build ", q: "  fail " } as any)
    );
    const logsReq = http.expectOne(
      (req) =>
        req.url === "/admin/make-logs" &&
        req.params.get("limit") === "25" &&
        req.params.get("status") === "success" &&
        req.params.get("target") === "build" &&
        req.params.get("q") === "fail"
    );
    logsReq.flush({ logFile: "", total: 0, items: [] });
    await expectAsync(logsPromise).toBeResolved();

    const runsPromise = firstValueFrom(service.listAdminStorageRedundancyRuns(999));
    const runsReq = http.expectOne((req) => req.url === "/admin/storage-redundancy/runs" && req.params.get("limit") === "200");
    runsReq.flush([]);
    await expectAsync(runsPromise).toBeResolved();
  });

  it("maps API and transport errors to stable messages", async () => {
    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ error: { error: "API_CODE" } })))
    ).toBeRejectedWithError("API_CODE");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ error: { message: ["first message", "second"] } })))
    ).toBeRejectedWithError("first message");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ error: { message: "direct message" } })))
    ).toBeRejectedWithError("direct message");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ status: 0 })))
    ).toBeRejectedWithError("translated:error.network");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ status: 401 })))
    ).toBeRejectedWithError("translated:error.unauthorized");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ status: 500, statusText: "Server exploded" })))
    ).toBeRejectedWithError("Server exploded");
  });

  it("exposes mail headers only when a csrf token is set", () => {
    expect((service as any).mailHeaders()).toBeUndefined();
    (service as any).mailCsrfToken = "csrf-token";
    expect((service as any).mailHeaders()).toEqual({ "x-csrf-token": "csrf-token" });
  });
});
