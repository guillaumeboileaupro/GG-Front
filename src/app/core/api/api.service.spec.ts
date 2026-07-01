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

  function expectHttp(
    observable: any,
    method: string,
    url: string,
    response: any,
    assertRequest?: (req: ReturnType<HttpTestingController["expectOne"]>) => void
  ) {
    const promise = firstValueFrom(observable);
    const req = http.expectOne((request) => request.url === url);
    expect(req.request.method).toBe(method);
    assertRequest?.(req);
    req.flush(response);
    return promise;
  }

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

  it("covers auth and contacts endpoint contracts", async () => {
    await expectAsync(expectHttp(service.initCsrf(), "GET", "/health", { status: "ok", timestamp: "now" }, (req) => {
      expect(req.request.withCredentials).toBeTrue();
    })).toBeResolved();

    await expectAsync(expectHttp(service.register({ email: "a@b.test", password: "secret" } as any), "POST", "/auth/register", {} as any, (req) => {
      expect(req.request.withCredentials).toBeTrue();
    })).toBeResolved();

    await expectAsync(expectHttp(service.logout(), "POST", "/auth/logout", { ok: true }, (req) => {
      expect(req.request.withCredentials).toBeTrue();
    })).toBeResolved();

    await expectAsync(expectHttp(service.me(), "GET", "/auth/me", { id: "me" } as any)).toBeResolved();

    await expectAsync(expectHttp(service.requestPasswordReset("user@example.test"), "POST", "/auth/forgot/request", { ok: true, expiresInMinutes: 15 } as any, (req) => {
      expect(req.request.body).toEqual({ email: "user@example.test", mode: "both" });
    })).toBeResolved();

    await expectAsync(expectHttp(service.confirmPasswordReset({ code: "123", newPassword: "new" }), "POST", "/auth/forgot/confirm", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.startGoogleOAuth(), "GET", "/api/auth/google/start", { url: "https://google.test" })).toBeResolved();
    await expectAsync(expectHttp(service.getGoogleAuthStatus(), "GET", "/api/auth/google/status", { connected: false })).toBeResolved();
    await expectAsync(expectHttp(service.disconnectGoogleAuth(), "POST", "/api/auth/google/disconnect", { ok: true })).toBeResolved();
    expect(service.googleAuthStartPath()).toBe("/api/auth/google/start");

    await expectAsync(expectHttp(service.listContacts(), "GET", "/contacts", [])).toBeResolved();
    await expectAsync(expectHttp(service.createContact({ name: "Ada" } as any), "POST", "/contacts", { id: "c1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateContact("c1", { name: "Grace" } as any), "PATCH", "/contacts/c1", { id: "c1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteContact("c1"), "DELETE", "/contacts/c1", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.startGoogleContactsOAuth(), "GET", "/contacts/google/start", { url: "https://google.test" })).toBeResolved();
    await expectAsync(expectHttp(service.getGoogleContactsStatus(), "GET", "/contacts/google/status", { connected: false } as any)).toBeResolved();
    await expectAsync(expectHttp(service.syncGoogleContacts(), "POST", "/contacts/google/sync", { ok: true } as any)).toBeResolved();
    await expectAsync(expectHttp(service.disconnectGoogleContacts(), "POST", "/contacts/google/disconnect", { ok: true })).toBeResolved();
  });

  it("covers drive, photos, raw, albums, shares and welcome endpoint contracts", async () => {
    await expectAsync(expectHttp(service.createUserFolder({ path: "docs" } as any), "POST", "/folders", { ok: true } as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteUserFilePath({ path: "docs/a.txt" } as any), "DELETE", "/files", { ok: true } as any, (req) => {
      expect(req.request.params.get("path")).toBe("docs/a.txt");
    })).toBeResolved();
    await expectAsync(expectHttp(service.moveUserFile({ from: "a", to: "b" } as any), "PUT", "/files/move", { ok: true } as any)).toBeResolved();
    await expectAsync(expectHttp(service.downloadUserFile("docs/a.txt"), "GET", "/files/download", new Blob(["x"]), (req) => {
      expect(req.request.params.get("path")).toBe("docs/a.txt");
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();
    await expectAsync(expectHttp(service.inspectUserZip("archive.zip"), "GET", "/files/zip/inspect", { zipPath: "archive.zip", entries: [] }, (req) => {
      expect(req.request.params.get("path")).toBe("archive.zip");
    })).toBeResolved();
    await expectAsync(expectHttp(service.extractUserZip({ zipPath: "archive.zip" }), "POST", "/files/zip/extract", { ok: true, destinationPath: "", extracted: 0 })).toBeResolved();

    await expectAsync(expectHttp(service.listDriveVolumes(), "GET", "/drive/volumes", { items: [] })).toBeResolved();
    await expectAsync(expectHttp(service.listDriveVolumesUsage(), "GET", "/drive/volumes/usage", { items: [], generatedAt: "now" })).toBeResolved();
    await expectAsync(expectHttp(service.listStorageVolumes(), "GET", "/storage/volumes", { items: [] })).toBeResolved();
    await expectAsync(expectHttp(service.listStorageDisks(), "GET", "/storage/disks", [])).toBeResolved();
    await expectAsync(expectHttp(service.createStorageFolder({ volumeId: "v1", parentPath: "/", name: "docs" }), "POST", "/storage/folders", { ok: true, path: "/docs" }, (req) => {
      expect(req.request.body.diskId).toBe("v1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.deleteStorageItem({ volumeId: "v1", path: "/docs" }), "DELETE", "/storage/item", { ok: true, path: "/docs" }, (req) => {
      expect(req.request.body).toEqual({ diskId: "v1", path: "/docs" });
    })).toBeResolved();
    await expectAsync(expectHttp(service.moveStorageItem({ volumeId: "v1", from: "/a", to: "/b" }), "PUT", "/storage/move", { ok: true, path: "/b" })).toBeResolved();
    await expectAsync(expectHttp(service.ensureStorageTarget({ volumeId: "v1", path: "/a", type: "file" }), "POST", "/storage/ensure-target", { targetType: "file", targetId: "1", targetName: "a" } as any)).toBeResolved();

    await expectAsync(expectHttp(service.listFiles({ page: 1, search: "", trashed: false }), "GET", "/drive/files", { items: [] }, (req) => {
      expect(req.request.params.get("page")).toBe("1");
      expect(req.request.params.get("search")).toBeNull();
      expect(req.request.params.get("trashed")).toBe("false");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listFolders({ parentId: "root", search: "docs", trashed: true }), "GET", "/drive/folders", { items: [] }, (req) => {
      expect(req.request.params.get("parentId")).toBe("root");
      expect(req.request.params.get("trashed")).toBe("true");
    })).toBeResolved();
    await expectAsync(expectHttp(service.createFolder({ name: "docs" } as any), "POST", "/drive/folders", { id: "f1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateFolder("f1", { name: "new" } as any), "PATCH", "/drive/folders/f1", { id: "f1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateFile("file1", { name: "new" }), "PATCH", "/drive/files/file1", { id: "file1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.moveFileToVolume("file1", "v1"), "PATCH", "/drive/files/file1/volume", { id: "file1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.moveFile("file1", null), "PATCH", "/drive/files/file1", { id: "file1" } as any, (req) => {
      expect(req.request.body).toEqual({ folderId: null });
    })).toBeResolved();
    await expectAsync(expectHttp(service.downloadFile("file1"), "GET", "/drive/files/file1/download", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();
    await expectAsync(expectHttp(service.deleteFile("file1"), "DELETE", "/drive/files/file1", null)).toBeResolved();
    await expectAsync(expectHttp(service.restoreFile("file1"), "POST", "/drive/files/file1/restore", null)).toBeResolved();

    await expectAsync(expectHttp(service.getTimeline({ page: 2, pageSize: 20 }), "GET", "/photos/timeline", { items: [] }, (req) => {
      expect(req.request.params.get("page")).toBe("2");
      expect(req.request.params.get("pageSize")).toBe("20");
    })).toBeResolved();
    await expectAsync(expectHttp(service.analyzePhotoAi("p1", ["cat"]), "POST", "/photos/p1/ai/analyze", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.searchPhotosByKeywords(["cat", "dog"], 5), "GET", "/photos/ai/search", { keywords: [], total: 0, items: [] }, (req) => {
      expect(req.request.params.get("keywords")).toBe("cat, dog");
      expect(req.request.params.get("limit")).toBe("5");
    })).toBeResolved();
    await expectAsync(expectHttp(service.scanPhotos("v1"), "POST", "/photos/scan", {} as any, (req) => {
      expect(req.request.body).toEqual({ volumeId: "v1" });
    })).toBeResolved();
    await expectAsync(expectHttp(service.deletePhoto("p1"), "DELETE", "/photos/p1", null)).toBeResolved();
    await expectAsync(expectHttp(service.updatePhoto("p1", { title: "new" } as any), "PATCH", "/photos/p1", { id: "p1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getPhotoThumbnail("p1"), "GET", "/photos/p1/thumbnail", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();
    await expectAsync(expectHttp(service.getPhoto("p1"), "GET", "/photos/p1", { id: "p1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getPhotoFile("p1"), "GET", "/photos/p1/file", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();

    await expectAsync(expectHttp(service.getRawSettings("p1"), "GET", "/photos/p1/raw/settings", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.saveRawSettings("p1", {} as any), "PUT", "/photos/p1/raw/settings", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.renderRawPreview("p1"), "POST", "/photos/p1/raw/render", new Blob(["x"]), (req) => {
      expect(req.request.body).toEqual({});
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();
    await expectAsync(expectHttp(service.exportRawJpeg("p1", { quality: 90 }), "POST", "/photos/p1/raw/export", new Blob(["x"]), (req) => {
      expect(req.request.body).toEqual({ quality: 90 });
    })).toBeResolved();
    await expectAsync(expectHttp(service.listRawPresets(), "GET", "/raw/presets", [])).toBeResolved();
    await expectAsync(expectHttp(service.createRawPreset({ name: "preset", settings: {} as any }), "POST", "/raw/presets", { id: "r1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteRawPreset("r1"), "DELETE", "/raw/presets/r1", null)).toBeResolved();
    await expectAsync(expectHttp(service.applyRawPreset("p1", "r1"), "POST", "/photos/p1/raw/apply-preset/r1", {} as any)).toBeResolved();

    await expectAsync(expectHttp(service.listAlbums(), "GET", "/albums", [])).toBeResolved();
    await expectAsync(expectHttp(service.getAlbum("a1"), "GET", "/albums/a1", { id: "a1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.createAlbum({ name: "A" } as any), "POST", "/albums", { id: "a1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateAlbum("a1", { name: "B" } as any), "PATCH", "/albums/a1", { id: "a1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.addImagesToAlbum("a1", ["p1"]), "POST", "/albums/a1/images", { id: "a1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.removeImageFromAlbum("a1", "p1"), "DELETE", "/albums/a1/images/p1", { id: "a1" } as any)).toBeResolved();

    await expectAsync(expectHttp(service.listShares(), "GET", "/shares", [])).toBeResolved();
    await expectAsync(expectHttp(service.ensureShare({ targetType: "file", targetId: "f1" } as any), "POST", "/shares", { id: "s1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateShare("s1", { expiresAt: null }), "PATCH", "/shares/s1", { id: "s1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.revokeShare("s1"), "DELETE", "/shares/s1", null)).toBeResolved();
    await expectAsync(expectHttp(service.reactivateShare("s1"), "POST", "/shares/s1/reactivate", { id: "s1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.resolvePublicShare("token"), "GET", "/s/token", {} as any)).toBeResolved();

    await expectAsync(expectHttp(service.getWelcomeLocations(), "GET", "/welcome/locations", [])).toBeResolved();
    await expectAsync(expectHttp(service.addWelcomeLocation({ name: "Paris", lat: 48.8, lon: 2.3 }), "POST", "/welcome/locations", { id: "loc" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.removeWelcomeLocation("loc"), "DELETE", "/welcome/locations/loc", null)).toBeResolved();
    await expectAsync(expectHttp(service.geocodeWelcome("Paris"), "GET", "/welcome/geocode", [], (req) => {
      expect(req.request.params.get("query")).toBe("Paris");
    })).toBeResolved();
    await expectAsync(expectHttp(service.getWelcomeWeather(48.8, 2.3), "GET", "/welcome/weather", {}, (req) => {
      expect(req.request.params.get("lat")).toBe("48.8");
      expect(req.request.params.get("lon")).toBe("2.3");
    })).toBeResolved();
  });
});
