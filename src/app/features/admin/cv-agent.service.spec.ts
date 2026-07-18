import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { TestBed } from "@angular/core/testing";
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

  it("calls the complete staged agent workflow through the local proxy", () => {
    service.models().subscribe();
    let request = http.expectOne("/cv-agent/models");
    expect(request.request.method).toBe("GET");
    request.flush({ active_selector: "gemini:model", options: [] });

    service.list().subscribe();
    request = http.expectOne("/cv-agent");
    expect(request.request.method).toBe("GET");
    request.flush([]);

    service.session().subscribe();
    request = http.expectOne("/cv-agent/session");
    expect(request.request.method).toBe("GET");
    request.flush({ messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null });

    service.chat("Bonjour", "gemini:model", "run-1").subscribe();
    request = http.expectOne("/cv-agent/chat");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({ message: "Bonjour", selector: "gemini:model", runId: "run-1" });
    request.flush({ messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null });

    service.clearSession().subscribe();
    request = http.expectOne("/cv-agent/session");
    expect(request.request.method).toBe("DELETE");
    request.flush({ messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null });

    const analysis = {
      company: "Example",
      role: "Engineer",
      offerText: "Une offre complète suffisamment longue pour permettre une analyse réelle.",
      selector: "gemini:model",
      variant: "auto",
      cvLang: "fr" as const,
      includeLetter: true,
      letterLang: "en" as const
    };
    service.analyze(analysis).subscribe();
    request = http.expectOne("/cv-agent/analyze");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual(analysis);
    request.flush({});

    const answers = [{ questionId: 4, question: "Question", answer: "Réponse" }];
    service.answer("app-1", answers, "gemini:model").subscribe();
    request = http.expectOne("/cv-agent/app-1/answers");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({ answers, selector: "gemini:model" });
    request.flush({});

    const generation = { selector: "gemini:model", cvLang: "fr" as const, includeLetter: true, letterLang: "en" as const };
    service.generate("app-1", generation).subscribe();
    request = http.expectOne("/cv-agent/app-1/generate");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual(generation);
    request.flush({});

    const revision = { ...generation, instruction: "Insiste sur le signal" };
    service.revise("app-1", revision).subscribe();
    request = http.expectOne("/cv-agent/app-1/revise");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual(revision);
    request.flush({});

    service.proposePublicProfile("Actualise", "gemini:model").subscribe();
    request = http.expectOne("/cv-agent/public-profile/propose");
    expect(request.request.method).toBe("POST");
    expect(request.request.body).toEqual({ instruction: "Actualise", selector: "gemini:model" });
    request.flush({ messages: [], pendingPublicProfileSummary: "Résumé", pendingPublicProfile: {} });

    service.applyPublicProfile().subscribe();
    request = http.expectOne("/cv-agent/public-profile/apply");
    expect(request.request.method).toBe("POST");
    request.flush({ ok: true, profile: {} });

    service.downloadCv("app-1").subscribe();
    request = http.expectOne("/cv-agent/app-1/download/cv");
    expect(request.request.responseType).toBe("blob");
    request.flush(new Blob(["cv"], { type: "application/pdf" }));

    service.downloadLetter("app-1").subscribe();
    request = http.expectOne("/cv-agent/app-1/download/letter");
    expect(request.request.responseType).toBe("blob");
    request.flush(new Blob(["letter"], { type: "application/pdf" }));

    service.update("app-1", { status: "reviewed", notes: "Relue" }).subscribe();
    request = http.expectOne("/cv-agent/app-1");
    expect(request.request.method).toBe("PATCH");
    request.flush({});

    service.remove("app-1").subscribe();
    request = http.expectOne("/cv-agent/app-1");
    expect(request.request.method).toBe("DELETE");
    request.flush({ ok: true });
  });

  it("uses a configured remote API outside local hosts", () => {
    config.apiUrl = " https://api.example.test ";
    spyOn(service as unknown as PrivateCvAgentService, "isLocalHost").and.returnValue(false);
    service.models().subscribe();
    http.expectOne("https://api.example.test/cv-agent/models").flush({ active_selector: "", options: [] });
  });

  it("keeps proxy paths without an API base and recognizes local hosts", () => {
    const privateService = service as unknown as PrivateCvAgentService;
    expect(privateService.isLocalHost("localhost")).toBeTrue();
    expect(privateService.isLocalHost("127.0.0.1")).toBeTrue();
    expect(privateService.isLocalHost("front.localhost")).toBeTrue();
    expect(privateService.isLocalHost("example.test")).toBeFalse();

    spyOn(privateService, "isLocalHost").and.returnValue(false);
    service.list().subscribe();
    http.expectOne("/cv-agent").flush([]);
  });
});
