import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
import { AppConfigService } from "../../core/config/app-config.service";
import { CvAgentService } from "./cv-agent.service";

describe("CvAgentService additional coverage", () => {
  let service: CvAgentService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: { apiUrl: "" } }
      ]
    });
    service = TestBed.inject(CvAgentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it("loads the private source corpus status", () => {
    const status = {
      total: 4,
      counts: { profile: 1, historical_cv: 3 },
      repository: "Resume_guillaume_boileau_phd.zip",
      sourceType: "local_zip",
      archiveName: "Resume_guillaume_boileau_phd.zip",
      branch: "local",
      commitSha: "local-abc123",
      importedAt: "2026-07-19T00:00:00.000Z"
    };

    service.sourceStatus().subscribe((value) => expect(value).toEqual(status));
    const request = http.expectOne("/cv-agent/sources/status");
    expect(request.request.method).toBe("GET");
    request.flush(status);
  });

  it("uploads a local ZIP archive for source import", () => {
    const result = {
      ok: true as const,
      dryRun: true,
      archiveName: "Resume_guillaume_boileau_phd.zip",
      checksum: "abc",
      totalEntries: 10,
      imported: 4,
      skipped: 6,
      counts: { profile: 1 },
      skippedReasons: { binary_or_deferred: 6 },
      facts: 56,
      competencies: 82
    };
    const file = new File(["zip"], "Resume_guillaume_boileau_phd.zip", { type: "application/zip" });

    service.importSourcesZip(file, true).subscribe((value) => expect(value).toEqual(result));
    const request = http.expectOne("/cv-agent/sources/import-zip");
    expect(request.request.method).toBe("POST");
    expect(request.request.body instanceof FormData).toBeTrue();
    expect(request.request.body.get("dryRun")).toBe("true");
    request.flush(result);
  });

  it("downloads CV and letter TeX sources as blobs", () => {
    service.downloadCvTex("app-1").subscribe((blob) => expect(blob.type).toBe("application/x-tex"));
    let request = http.expectOne("/cv-agent/app-1/download/cv/tex");
    expect(request.request.method).toBe("GET");
    expect(request.request.responseType).toBe("blob");
    request.flush(new Blob(["cv"], { type: "application/x-tex" }));

    service.downloadLetterTex("app-1").subscribe((blob) => expect(blob.type).toBe("application/x-tex"));
    request = http.expectOne("/cv-agent/app-1/download/letter/tex");
    expect(request.request.method).toBe("GET");
    expect(request.request.responseType).toBe("blob");
    request.flush(new Blob(["letter"], { type: "application/x-tex" }));
  });
});
