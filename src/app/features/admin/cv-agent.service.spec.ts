import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { AppConfigService } from "../../core/config/app-config.service";
import { CvAgentService } from "./cv-agent.service";

type PrivateCvAgentService = {
  isLocalHost(host: string): boolean;
};

describe("CvAgentService", () => {
  let service: CvAgentService;
  let http: HttpTestingController;
  const config = { apiUrl: "" };

  beforeEach(() => {
    config.apiUrl = "";
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AppConfigService, useValue: config }
      ]
    });
    service = TestBed.inject(CvAgentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it("calls every CV agent endpoint through the local proxy", () => {
    service.list().subscribe();
    let request = http.expectOne("/cv-agent");
    expect(request.request.method).toBe("GET");
    request.flush([]);

    service.session().subscribe();
    request = http.expectOne("/cv-agent/session");
    expect(request.request.method).toBe("GET");
    request.flush({ messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null });

    service.chat("Bonjour").subscribe();
    request = http.expectOne("/cv-agent/chat");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({ message: "Bonjour" });
    request.flush({ messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null });

    service.clearSession().subscribe();
    request = http.expectOne("/cv-agent/session");
    expect(request.request.method).toBe("DELETE");
    request.flush({ messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null });

    const payload = {
      company: "Example",
      role: "Engineer",
      offerText: "Une offre complète suffisamment longue pour permettre la génération de la candidature.",
      language: "fr"
    };
    service.generate(payload).subscribe();
    request = http.expectOne("/cv-agent/generate");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual(payload);
    request.flush({});

    service.proposePublicProfile("Actualise").subscribe();
    request = http.expectOne("/cv-agent/public-profile/propose");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({ instruction: "Actualise" });
    request.flush({ messages: [], pendingPublicProfileSummary: "Résumé", pendingPublicProfile: {} });

    service.applyPublicProfile().subscribe();
    request = http.expectOne("/cv-agent/public-profile/apply");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({});
    request.flush({ ok: true, profile: {} });

    service.downloadCv("app-1").subscribe();
    request = http.expectOne("/cv-agent/app-1/download/cv");
    expect(request.request.method).toBe("GET");
    expect(request.request.responseType).toBe("blob");
    request.flush(new Blob(["cv"], { type: "application/pdf" }));

    service.downloadLetter("app-1").subscribe();
    request = http.expectOne("/cv-agent/app-1/download/letter");
    expect(request.request.method).toBe("GET");
    expect(request.request.responseType).toBe("blob");
    request.flush(new Blob(["letter"], { type: "application/pdf" }));

    service.update("app-1", { status: "reviewed", notes: "Relue" }).subscribe();
    request = http.expectOne("/cv-agent/app-1");
    expect(request.request.method).toBe("PATCH");
    expect(request.request.body).toEqual({ status: "reviewed", notes: "Relue" });
    request.flush({});

    service.remove("app-1").subscribe();
    request = http.expectOne("/cv-agent/app-1");
    expect(request.request.method).toBe("DELETE");
    request.flush({ ok: true });
  });

  it("uses a configured remote API outside local hosts", () => {
    config.apiUrl = " https://api.example.test ";
    spyOn(service as unknown as PrivateCvAgentService, "isLocalHost").and.returnValue(false);

    service.list().subscribe();

    const request = http.expectOne("https://api.example.test/cv-agent");
    expect(request.request.method).toBe("GET");
    request.flush([]);
  });

  it("keeps proxy paths when no API base is configured", () => {
    spyOn(service as unknown as PrivateCvAgentService, "isLocalHost").and.returnValue(false);

    service.list().subscribe();

    const request = http.expectOne("/cv-agent");
    expect(request.request.method).toBe("GET");
    request.flush([]);
  });

  it("recognizes every supported local hostname", () => {
    const privateService = service as unknown as PrivateCvAgentService;
    expect(privateService.isLocalHost("localhost")).toBeTrue();
    expect(privateService.isLocalHost("127.0.0.1")).toBeTrue();
    expect(privateService.isLocalHost("front.localhost")).toBeTrue();
    expect(privateService.isLocalHost("example.test")).toBeFalse();
  });
});
