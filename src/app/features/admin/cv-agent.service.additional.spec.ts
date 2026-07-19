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

  it("loads and synchronizes the private source corpus", () => {
    const status = {
      total: 4,
      counts: { profile: 1, historical_cv: 3 },
      repository: "guillaumeboileaupro/CV",
      branch: "main",
      commitSha: "abc123",
      importedAt: "2026-07-19T00:00:00.000Z"
    };

    service.sourceStatus().subscribe((value) => expect(value).toEqual(status));
    let request = http.expectOne("/cv-agent/sources/status");
    expect(request.request.method).toBe("GET");
    request.flush(status);

    service.syncSources().subscribe((value) => expect(value).toEqual(status));
    request = http.expectOne("/cv-agent/sources/sync");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({});
    request.flush(status);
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
