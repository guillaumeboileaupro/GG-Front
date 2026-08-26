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
    cfg.apiUrl = "";
    expect((service as any).url("/auth/me")).toBe("/auth/me");
    cfg.apiUrl = "https://api.example.test";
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

    const rootListPromise = firstValueFrom(service.listUserFiles());
    const rootListReq = http.expectOne((req) => req.url === "/files" && req.params.keys().length === 0);
    rootListReq.flush({ path: "", items: [] });
    await expectAsync(rootListPromise).toBeResolved();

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

    const plainStorageFile = new File(["plain"], "plain.jpg", { type: "image/jpeg" });
    service.uploadStorageFiles("disk1", [plainStorageFile]).subscribe();
    const plainStorageUploadReq = http.expectOne("/storage/upload");
    expect(plainStorageUploadReq.request.body.get("path")).toBeNull();
    expect((plainStorageUploadReq.request.body.getAll("files") || []).length).toBe(1);
    plainStorageUploadReq.flush({ ok: true, uploaded: [] });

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

  it("covers default branch handling for parameterless endpoint helpers", async () => {
    await expectAsync(expectHttp(service.listFiles(), "GET", "/drive/files", { items: [] }, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.listFolders(), "GET", "/drive/folders", { items: [] }, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.getTimeline(), "GET", "/photos/timeline", { items: [] }, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.analyzePhotoAi("p1"), "POST", "/photos/p1/ai/analyze", {} as any, (req) => {
      expect(req.request.body).toEqual({ keywords: [] });
    })).toBeResolved();
    await expectAsync(expectHttp(service.searchPhotosByKeywords("cat"), "GET", "/photos/ai/search", { keywords: [], total: 0, items: [] }, (req) => {
      expect(req.request.params.get("keywords")).toBe("cat");
      expect(req.request.params.get("limit")).toBe("80");
    })).toBeResolved();
    await expectAsync(expectHttp(service.scanPhotos(), "POST", "/photos/scan", {} as any, (req) => {
      expect(req.request.body).toEqual({});
    })).toBeResolved();
    await expectAsync(expectHttp(service.exportRawJpeg("p1"), "POST", "/photos/p1/raw/export", new Blob(["x"]), (req) => {
      expect(req.request.body).toEqual({});
    })).toBeResolved();
    await expectAsync(expectHttp(service.getWeather(), "GET", "/api/weather", {} as any, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.runVaultwardenSync(), "POST", "/vault/sync/run", {} as any, (req) => {
      expect(req.request.body).toEqual({});
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGooglePeopleContacts(), "GET", "/google/people/contacts", [], (req) => {
      expect(req.request.params.get("max")).toBe("50");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGoogleCalendarEvents(), "GET", "/google/calendar/events", { connected: true, items: [] }, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.listMailMessages(), "GET", "/mail/unified/messages", {} as any, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGmailMessages(), "GET", "/mail/gmail/messages", {} as any, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGoogleGmailMessages(), "GET", "/google/gmail/messages", {} as any, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.getPublicOrcidWorks(), "GET", "/public/orcid/works", {} as any, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.getPublicOrcidProfile("0000"), "GET", "/public/orcid/profile", {} as any, (req) => {
      expect(req.request.params.get("orcid")).toBe("0000");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listAdminStorageRedundancyRuns(), "GET", "/admin/storage-redundancy/runs", [], (req) => {
      expect(req.request.params.get("limit")).toBe("50");
    })).toBeResolved();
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
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ error: { code: "API_CODE_ALT" } })))
    ).toBeRejectedWithError("API_CODE_ALT");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ status: 0 })))
    ).toBeRejectedWithError("translated:error.network");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ status: 401 })))
    ).toBeRejectedWithError("translated:error.unauthorized");

    await expectAsync(
      firstValueFrom((service as any).handleError(new HttpErrorResponse({ status: 500, statusText: "Server exploded" })))
    ).toBeRejectedWithError("Server exploded");

    await expectAsync(
      firstValueFrom((service as any).handleError({ status: 500, statusText: "", error: {} } as HttpErrorResponse))
    ).toBeRejectedWithError("translated:error.generic");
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

    await expectAsync(
      expectHttp(service.listContacts(), "GET", "/contacts", { items: [], page: 1, pageSize: 500, total: 0 })
    ).toBeResolved();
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

    const driveFile = new File(["drive"], "drive.txt", { type: "text/plain" });
    const driveUploadEvents: unknown[] = [];
    service.uploadFile("folder1", driveFile, "volume1").subscribe((event) => driveUploadEvents.push(event));
    const driveUploadReq = http.expectOne("/drive/files");
    expect(driveUploadReq.request.method).toBe("POST");
    expect(driveUploadReq.request.reportProgress).toBeTrue();
    expect(driveUploadReq.request.body.get("volumeId")).toBe("volume1");
    expect(driveUploadReq.request.body.get("folderId")).toBe("folder1");
    expect(driveUploadReq.request.body.get("file")).toBe(driveFile);
    driveUploadReq.flush({ id: "file2" } as any);
    expect(driveUploadEvents.length).toBeGreaterThan(0);

    const rootDriveUploadEvents: unknown[] = [];
    service.uploadFile(null, driveFile).subscribe((event) => rootDriveUploadEvents.push(event));
    const rootDriveUploadReq = http.expectOne("/drive/files");
    expect(rootDriveUploadReq.request.body.get("volumeId")).toBeNull();
    expect(rootDriveUploadReq.request.body.get("folderId")).toBeNull();
    expect(rootDriveUploadReq.request.body.get("file")).toBe(driveFile);
    rootDriveUploadReq.flush({ id: "file3" } as any);
    expect(rootDriveUploadEvents.length).toBeGreaterThan(0);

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
    await expectAsync(expectHttp(service.downloadPhoto("p1"), "GET", "/photos/p1/download", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();

    const photoFiles = [
      new File(["one"], "one.jpg", { type: "image/jpeg" }),
      new File(["two"], "two.jpg", { type: "image/jpeg" })
    ];
    const photoUploadEvents: unknown[] = [];
    service.uploadPhotos(photoFiles, "volume1").subscribe((event) => photoUploadEvents.push(event));
    const photoUploadReq = http.expectOne("/photos/upload");
    expect(photoUploadReq.request.method).toBe("POST");
    expect(photoUploadReq.request.reportProgress).toBeTrue();
    expect(photoUploadReq.request.body.get("volumeId")).toBe("volume1");
    expect(photoUploadReq.request.body.getAll("files")).toEqual(photoFiles);
    photoUploadReq.flush({ ok: true } as any);
    expect(photoUploadEvents.length).toBeGreaterThan(0);

    const photoUploadNoVolumeEvents: unknown[] = [];
    service.uploadPhotos(photoFiles).subscribe((event) => photoUploadNoVolumeEvents.push(event));
    const photoUploadNoVolumeReq = http.expectOne("/photos/upload");
    expect(photoUploadNoVolumeReq.request.body.get("volumeId")).toBeNull();
    expect(photoUploadNoVolumeReq.request.body.getAll("files")).toEqual(photoFiles);
    photoUploadNoVolumeReq.flush({ ok: true } as any);
    expect(photoUploadNoVolumeEvents.length).toBeGreaterThan(0);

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

  it("covers monitoring, weather, vault and calendar endpoint contracts", async () => {
    await expectAsync(expectHttp(service.getMonitoringSummary(), "GET", "/api/monitoring/summary", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getMonitoringDisks(), "GET", "/api/monitoring/disks", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getMonitoringNetwork(), "GET", "/api/monitoring/network", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getMonitoringHealth(), "GET", "/api/monitoring/health", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getMonitoringProcesses(), "GET", "/api/monitoring/processes", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getMonitoringFilesystems(), "GET", "/api/monitoring/filesystems", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateMonitoringPort("api", { enabled: true } as any), "PATCH", "/api/monitoring/ports/api", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getWeather({ q: "Paris", city: "Paris", country: "FR" }), "GET", "/api/weather", {} as any, (req) => {
      expect(req.request.params.get("q")).toBe("Paris");
      expect(req.request.params.get("city")).toBe("Paris");
      expect(req.request.params.get("country")).toBe("FR");
    })).toBeResolved();

    await expectAsync(expectHttp(service.listVaultEntries(), "GET", "/vault/entries", [])).toBeResolved();
    await expectAsync(expectHttp(service.createVaultEntry({ name: "entry" } as any), "POST", "/vault/entries", { id: "v1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateVaultEntry("v1", { name: "updated" } as any), "PATCH", "/vault/entries/v1", { id: "v1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteVaultEntry("v1"), "DELETE", "/vault/entries/v1", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.getVaultEntrySecret("v1"), "GET", "/vault/entries/v1/secret", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getVaultPasswordChecks(), "GET", "/vault/entries/checks", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getVaultwardenSyncStatus(), "GET", "/vault/sync/status", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.provisionVaultwardenUser(), "POST", "/vault/sync/provision", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.prepareVaultwardenSync(), "POST", "/vault/sync/prepare", {} as any, (req) => {
      expect(req.request.body).toEqual({});
    })).toBeResolved();
    await expectAsync(expectHttp(service.runVaultwardenSync({ dryRun: true } as any), "POST", "/vault/sync/run", {} as any, (req) => {
      expect(req.request.body).toEqual({ dryRun: true });
    })).toBeResolved();

    await expectAsync(expectHttp(service.getPublicContactInfo(), "GET", "/public/contact", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.submitPublicContact({ name: "Ada", email: "a@b.test", message: "Hi" } as any), "POST", "/public/contact", { ok: true, stored: true, delivered: true })).toBeResolved();
    await expectAsync(expectHttp(service.listEvents(), "GET", "/calendar/events", [])).toBeResolved();
    await expectAsync(expectHttp(service.createEvent({ title: "Meet" } as any), "POST", "/calendar/events", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateEvent("e1", { title: "Updated" } as any), "PATCH", "/calendar/events/e1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteEvent("e1"), "DELETE", "/calendar/events/e1", null)).toBeResolved();

    await expectAsync(expectHttp(service.listGoogleCalendars(), "GET", "/google/calendar/list", { connected: true, items: [] })).toBeResolved();
    await expectAsync(expectHttp(service.listGoogleDriveFiles(), "GET", "/google/drive/files", [], (req) => {
      expect(req.request.params.get("folderId")).toBe("root");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGoogleDriveFiles("folder1"), "GET", "/google/drive/files", [], (req) => {
      expect(req.request.params.get("folderId")).toBe("folder1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGooglePeopleContacts(25), "GET", "/google/people/contacts", [], (req) => {
      expect(req.request.params.get("max")).toBe("25");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGoogleCalendarEvents({ calendarId: "primary", maxResults: 5, timeMin: "", timeMax: "tomorrow" }), "GET", "/google/calendar/events", { connected: true, items: [] }, (req) => {
      expect(req.request.params.get("calendarId")).toBe("primary");
      expect(req.request.params.get("maxResults")).toBe("5");
      expect(req.request.params.get("timeMin")).toBeNull();
      expect(req.request.params.get("timeMax")).toBe("tomorrow");
    })).toBeResolved();
    await expectAsync(expectHttp(service.createGoogleCalendarEvent({ summary: "Call", start: "10:00", end: "11:00" }), "POST", "/google/calendar/events", {} as any)).toBeResolved();
  });

  it("covers mail, cv and admin endpoint contracts", async () => {
    expect(service.mailGoogleAuthUrl()).toBe("/mail/google");
    service.setMailCsrfToken("csrf-token");
    await expectAsync(expectHttp(service.issueMailCsrfToken(), "GET", "/mail/csrf", { token: "csrf" })).toBeResolved();
    await expectAsync(expectHttp(service.listMailAccounts(), "GET", "/mail/accounts", [])).toBeResolved();
    await expectAsync(expectHttp(service.createImapAccount({ email: "a@b.test" } as any), "POST", "/mail/accounts/imap", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.testImapSmtpAccount({ imap: {} as any, smtp: {} as any }), "POST", "/mail/accounts/imap-smtp/test", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.createImapSmtpAccount({ email: "a@b.test", imap: {} as any, smtp: {} as any }), "POST", "/mail/accounts/imap-smtp", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.setDefaultMailAccount("acc1"), "PATCH", "/mail/accounts/acc1/default", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteMailAccount("acc1"), "DELETE", "/mail/accounts/acc1", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.listMailLabels("acc1"), "GET", "/mail/unified/labels", [], (req) => {
      expect(req.request.params.get("accountId")).toBe("acc1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.createMailLabel({ name: "Work" }, "acc1"), "POST", "/mail/unified/labels", {} as any, (req) => {
      expect(req.request.headers.get("x-csrf-token")).toBe("csrf-token");
      expect(req.request.params.get("accountId")).toBe("acc1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listMailMessages({ accountId: "acc1", label: "INBOX", pageToken: "", q: "from:ada" }), "GET", "/mail/unified/messages", {} as any, (req) => {
      expect(req.request.params.get("accountId")).toBe("acc1");
      expect(req.request.params.get("label")).toBe("INBOX");
      expect(req.request.params.get("pageToken")).toBeNull();
      expect(req.request.params.get("q")).toBe("from:ada");
    })).toBeResolved();
    await expectAsync(expectHttp(service.getMailThread("t1", "acc1"), "GET", "/mail/unified/thread/t1", {} as any, (req) => {
      expect(req.request.params.get("accountId")).toBe("acc1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.downloadMailAttachmentUnified("m1", "a1", "acc1"), "GET", "/mail/unified/attachments/m1/a1", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
      expect(req.request.params.get("accountId")).toBe("acc1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.sendMail({ subject: "Hi" }, "acc1"), "POST", "/mail/unified/send", {}, (req) => {
      expect(req.request.headers.get("x-csrf-token")).toBe("csrf-token");
      expect(req.request.params.get("accountId")).toBe("acc1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.replyMail({ id: "m1" }, "acc1"), "POST", "/mail/unified/reply", {})).toBeResolved();
    await expectAsync(expectHttp(service.forwardMail({ id: "m1" }, "acc1"), "POST", "/mail/unified/forward", {})).toBeResolved();
    await expectAsync(expectHttp(service.modifyMail({ id: "m1" }, "acc1"), "POST", "/mail/unified/modify", {})).toBeResolved();
    await expectAsync(expectHttp(service.listMailDrafts("acc1"), "GET", "/mail/unified/drafts", [], (req) => {
      expect(req.request.params.get("accountId")).toBe("acc1");
    })).toBeResolved();
    await expectAsync(expectHttp(service.getMailDraft("d1", "acc1"), "GET", "/mail/unified/drafts/d1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.createMailDraft({ subject: "Draft" }, "acc1"), "POST", "/mail/unified/drafts", {})).toBeResolved();
    await expectAsync(expectHttp(service.updateMailDraft("d1", { subject: "Updated" }, "acc1"), "PUT", "/mail/unified/drafts/d1", {})).toBeResolved();
    await expectAsync(expectHttp(service.sendMailDraft("d1", "acc1"), "POST", "/mail/unified/drafts/d1/send", {})).toBeResolved();
    await expectAsync(expectHttp(service.deleteMailDraft("d1", "acc1"), "DELETE", "/mail/unified/drafts/d1", {})).toBeResolved();

    await expectAsync(expectHttp(service.listGmailLabels(), "GET", "/mail/gmail/labels", [])).toBeResolved();
    await expectAsync(expectHttp(service.createGmailLabel({ name: "Work" }), "POST", "/mail/gmail/labels", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.listGmailMessages({ label: "INBOX", pageToken: "", q: "x" }), "GET", "/mail/gmail/messages", {} as any, (req) => {
      expect(req.request.params.get("label")).toBe("INBOX");
      expect(req.request.params.get("pageToken")).toBeNull();
      expect(req.request.params.get("q")).toBe("x");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listGoogleGmailMessages({ label: "INBOX", max: 10 }), "GET", "/google/gmail/messages", {} as any, (req) => {
      expect(req.request.params.get("max")).toBe("10");
    })).toBeResolved();
    await expectAsync(expectHttp(service.getGoogleGmailMessage("m1"), "GET", "/google/gmail/message/m1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.sendGoogleGmail({ subject: "Hi" }), "POST", "/google/gmail/send", {})).toBeResolved();
    await expectAsync(expectHttp(service.getGmailThread("t1"), "GET", "/mail/gmail/thread/t1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.sendGmail({ subject: "Hi" }), "POST", "/mail/gmail/send", {})).toBeResolved();
    await expectAsync(expectHttp(service.replyGmail({ id: "m1" }), "POST", "/mail/gmail/reply", {})).toBeResolved();
    await expectAsync(expectHttp(service.forwardGmail({ id: "m1" }), "POST", "/mail/gmail/forward", {})).toBeResolved();
    await expectAsync(expectHttp(service.modifyGmail({ id: "m1" }), "POST", "/mail/gmail/modify", {})).toBeResolved();
    await expectAsync(expectHttp(service.listDrafts(), "GET", "/mail/gmail/drafts", [])).toBeResolved();
    await expectAsync(expectHttp(service.getDraft("d1"), "GET", "/mail/gmail/drafts/d1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.createDraft({ subject: "Draft" }), "POST", "/mail/gmail/drafts", {})).toBeResolved();
    await expectAsync(expectHttp(service.updateDraft("d1", { subject: "Updated" }), "PUT", "/mail/gmail/drafts/d1", {})).toBeResolved();
    await expectAsync(expectHttp(service.sendDraft("d1"), "POST", "/mail/gmail/drafts/d1/send", {})).toBeResolved();
    await expectAsync(expectHttp(service.deleteDraft("d1"), "DELETE", "/mail/gmail/drafts/d1", {})).toBeResolved();

    const uploadPromise = firstValueFrom(service.uploadMailAttachment(new File(["x"], "a.txt")));
    const uploadReq = http.expectOne("/mail/upload");
    expect(uploadReq.request.method).toBe("POST");
    expect(uploadReq.request.body.get("file")).toEqual(jasmine.any(File));
    uploadReq.flush({ id: "up1" } as any);
    await expectAsync(uploadPromise).toBeResolved();
    await expectAsync(expectHttp(service.downloadMailAttachment("m1", "a1"), "GET", "/mail/gmail/attachments/m1/a1", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();

    const cvListPromise = firstValueFrom(service.listCv());
    http.expectOne("/cv/me").flush({ id: "cv1" } as any);
    await expectAsync(cvListPromise).toBeResolvedTo([{ id: "cv1" } as any]);
    await expectAsync(expectHttp(service.getCv("ignored"), "GET", "/cv/me", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.createCv({ title: "CV" } as any), "PATCH", "/cv/me", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateCv("ignored", { title: "CV" } as any), "PATCH", "/cv/me", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getCvMe(), "GET", "/cv/me", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateCvMe({ title: "CV" } as any), "PATCH", "/cv/me", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.importCvOrcid({ orcidId: "0000" }), "POST", "/cv/import/orcid", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.importCvLinkedin({ url: "x" }), "POST", "/cv/import/linkedin", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.startCvLinkedinOAuth(), "GET", "/cv/linkedin/start", { url: "https://linkedin.test" })).toBeResolved();
    await expectAsync(expectHttp(service.importCvResearchGate({ url: "x" }), "POST", "/cv/import/researchgate", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.refreshCv(), "POST", "/cv/refresh", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getCvHelperProfile(), "GET", "/cv/helper/profile", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.validateCvHelperProfile({} as any), "POST", "/cv/helper/profile/validate", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.saveCvHelperProfile({} as any), "PUT", "/cv/helper/profile", {} as any)).toBeResolved();
    const cvZipPromise = firstValueFrom(service.parseCvHelperLinkedinZip(new File(["zip"], "linkedin.zip")));
    const cvZipReq = http.expectOne("/cv/helper/parse-linkedin-zip");
    expect(cvZipReq.request.body.get("file")).toEqual(jasmine.any(File));
    cvZipReq.flush({} as any);
    await expectAsync(cvZipPromise).toBeResolved();
    await expectAsync(expectHttp(service.getPublicCv("slug"), "GET", "/cv/slug", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getLatestPublicCv(), "GET", "/cv/latest", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getLegacyPublicCv("cv1"), "GET", "/cv/cv1", { id: "cv1" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateUserMe({ displayName: "Ada" }), "PATCH", "/users/me", { id: "me" } as any)).toBeResolved();
    await expectAsync(expectHttp(service.getPublicOrcidWorks("0000"), "GET", "/public/orcid/works", {} as any, (req) => {
      expect(req.request.params.get("orcid")).toBe("0000");
    })).toBeResolved();
    await expectAsync(expectHttp(service.getPublicOrcidProfile(), "GET", "/public/orcid/profile", {} as any, (req) => {
      expect(req.request.params.keys()).toEqual([]);
    })).toBeResolved();
    await expectAsync(expectHttp(service.getCvGithubData(), "GET", "/cv/github", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getCvHalData(), "GET", "/cv/hal", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getCvThesisData(), "GET", "/cv/thesis", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getPublicCvProfileJson(), "GET", "/cv/profile-json", {} as any)).toBeResolved();

    await expectAsync(expectHttp(service.getAdminStats(), "GET", "/admin/stats", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.getAdminStorageRedundancyStatus(), "GET", "/admin/storage-redundancy/status", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.listAdminStorageRedundancyRuns(Number.NaN), "GET", "/admin/storage-redundancy/runs", [], (req) => {
      expect(req.request.params.get("limit")).toBe("50");
    })).toBeResolved();
    await expectAsync(expectHttp(service.runAdminStorageRedundancySync(), "POST", "/admin/storage-redundancy/sync", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.runAdminStorageRedundancyVerify(), "POST", "/admin/storage-redundancy/verify", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.runAdminStorageRedundancyRepair({ target: "disk1", source: "disk2" }), "POST", "/admin/storage-redundancy/repair", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.downloadAdminMakeLogsExport({ from: " 2024-01-01 ", to: " 2024-01-02 ", status: "failure", target: " build ", q: " err " } as any), "GET", "/admin/make-logs/export", new Blob(["x"]), (req) => {
      expect(req.request.params.get("from")).toBe("2024-01-01");
      expect(req.request.params.get("to")).toBe("2024-01-02");
      expect(req.request.params.get("status")).toBe("failure");
      expect(req.request.params.get("target")).toBe("build");
      expect(req.request.params.get("q")).toBe("err");
      expect(req.request.responseType).toBe("blob");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listAdminErrorLogs({ limit: 10, source: "api", statusCode: 500, q: " fail ", from: " a ", to: " b " } as any), "GET", "/admin/error-logs", { items: [] } as any, (req) => {
      expect(req.request.params.get("limit")).toBe("10");
      expect(req.request.params.get("source")).toBe("api");
      expect(req.request.params.get("statusCode")).toBe("500");
      expect(req.request.params.get("q")).toBe("fail");
      expect(req.request.params.get("from")).toBe("a");
      expect(req.request.params.get("to")).toBe("b");
    })).toBeResolved();
    await expectAsync(expectHttp(service.downloadAdminErrorLogsExport({ source: "api", statusCode: 404, q: " miss ", from: " a ", to: " b " } as any), "GET", "/admin/error-logs/export", new Blob(["x"]), (req) => {
      expect(req.request.responseType).toBe("blob");
      expect(req.request.params.get("statusCode")).toBe("404");
    })).toBeResolved();
    await expectAsync(expectHttp(service.listUsers(), "GET", "/admin/users", [])).toBeResolved();
    await expectAsync(expectHttp(service.createUser({ name: "Ada", email: "a@b.test", role: "user", password: "secret" }), "POST", "/admin/users", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateUser("u1", { name: "Grace" }), "PATCH", "/admin/users/u1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.resetUserPassword("u1"), "POST", "/admin/users/u1/reset-password", { ok: true, tempPassword: "tmp" })).toBeResolved();
    await expectAsync(expectHttp(service.toggleUserActive("u1"), "POST", "/admin/users/u1/toggle-active", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteUser("u1"), "DELETE", "/admin/users/u1", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.listGroups(), "GET", "/admin/groups", [])).toBeResolved();
    await expectAsync(expectHttp(service.createGroup({ name: "Group" }), "POST", "/admin/groups", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateGroup("g1", { name: "New" }), "PATCH", "/admin/groups/g1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateGroupMembers("g1", { add: ["u1"] }), "POST", "/admin/groups/g1/members", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteGroup("g1"), "DELETE", "/admin/groups/g1", { ok: true })).toBeResolved();
    await expectAsync(expectHttp(service.listAcl(), "GET", "/admin/acl", [])).toBeResolved();
    await expectAsync(expectHttp(service.createAcl({ targetType: "module", subjectType: "user", subjectId: "u1", permission: "read" }), "POST", "/admin/acl", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.updateAcl("acl1", { permission: "deny" }), "PATCH", "/admin/acl/acl1", {} as any)).toBeResolved();
    await expectAsync(expectHttp(service.deleteAcl("acl1"), "DELETE", "/admin/acl/acl1", { ok: true })).toBeResolved();
  });
});
