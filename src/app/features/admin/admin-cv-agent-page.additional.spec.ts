import { DomSanitizer, SafeResourceUrl } from "@angular/platform-browser";
import { of, throwError } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import {
  CvAgentModelOption,
  CvAgentService,
  CvAgentSessionDto,
  CvAgentSourceStatus,
  CvApplicationDto
} from "./cv-agent.service";

const model: CvAgentModelOption = {
  selector: "gemini:gemini-3.5-flash",
  provider: "gemini",
  model: "gemini-3.5-flash",
  label: "Gemini",
  key_env: "GEMINI_API_KEY",
  configured: true,
  free: true,
  recommended: true,
  experimental: false,
  note: ""
};

const sourceStatus: CvAgentSourceStatus = {
  total: 6,
  counts: { profile: 1, historical_cv: 5 },
  repository: "Resume_guillaume_boileau_phd.zip",
  sourceType: "local_zip",
  archiveName: "Resume_guillaume_boileau_phd.zip",
  branch: "local",
  commitSha: "local-abc123",
  importedAt: "2026-07-19T00:00:00.000Z"
};

const emptySession: CvAgentSessionDto = {
  messages: [],
  pendingPublicProfileSummary: "",
  pendingPublicProfile: null
};

function application(overrides: Partial<CvApplicationDto> = {}): CvApplicationDto {
  return {
    id: "app-1",
    agentRunId: "run-1",
    company: "Éxample SAS",
    role: "Ingénieur logiciel",
    offerUrl: "",
    offerText: "Offre complète",
    cvLang: "fr",
    letterLang: "fr",
    includeLetter: true,
    selector: model.selector,
    variant: "auto",
    status: "generated",
    engine: "cv-repository",
    model: model.selector,
    analysis: {
      keywords: [],
      requiredSkills: [],
      strengths: [],
      gaps: [],
      recommendations: []
    },
    targetedCv: { title: "Ingénieur", summary: "Résumé", skills: [], experiences: [] },
    questions: [],
    coverLetter: "Lettre",
    templateName: "AltaCV",
    cvDownloadReady: true,
    letterDownloadReady: true,
    cvTexReady: true,
    letterTexReady: true,
    notes: "",
    createdAt: "2026-07-19",
    updatedAt: "2026-07-19",
    ...overrides
  };
}

type PrivateComponent = {
  downloadBlob(blob: Blob, filename: string): void;
  errorMessage(error: unknown, fallback: "loadError"): string;
};

function setup(withSanitizer = true) {
  const agent = jasmine.createSpyObj<CvAgentService>("CvAgentService", [
    "models",
    "sourceStatus",
    "importSourcesZip",
    "list",
    "session",
    "chat",
    "clearSession",
    "analyze",
    "answer",
    "generate",
    "revise",
    "proposePublicProfile",
    "applyPublicProfile",
    "downloadCv",
    "downloadLetter",
    "downloadCvTex",
    "downloadLetterTex",
    "update",
    "remove"
  ]);
  const i18n = jasmine.createSpyObj<I18nService>("I18nService", ["getLocale"]);
  const sanitizer = jasmine.createSpyObj<DomSanitizer>("DomSanitizer", ["bypassSecurityTrustResourceUrl"]);
  i18n.getLocale.and.returnValue("fr");
  sanitizer.bypassSecurityTrustResourceUrl.and.returnValue("safe-preview" as unknown as SafeResourceUrl);
  agent.models.and.returnValue(of({ active_selector: model.selector, options: [model] }));
  agent.sourceStatus.and.returnValue(of(sourceStatus));
  agent.importSourcesZip.and.returnValue(of({
    ok: true,
    dryRun: false,
    archiveName: "Resume_guillaume_boileau_phd.zip",
    checksum: "local-abc123",
    totalEntries: 10,
    imported: 6,
    skipped: 4,
    counts: sourceStatus.counts,
    skippedReasons: {},
    facts: 56,
    competencies: 82,
    status: sourceStatus
  }));
  agent.list.and.returnValue(of([]));
  agent.session.and.returnValue(of(emptySession));
  agent.chat.and.returnValue(of(emptySession));
  agent.clearSession.and.returnValue(of(emptySession));
  agent.analyze.and.returnValue(of(application()));
  agent.answer.and.returnValue(of(application()));
  agent.generate.and.returnValue(of(application()));
  agent.revise.and.returnValue(of(application()));
  agent.proposePublicProfile.and.returnValue(of(emptySession));
  agent.applyPublicProfile.and.returnValue(of({ ok: true, profile: {} }));
  agent.downloadCv.and.returnValue(of(new Blob(["cv"], { type: "application/pdf" })));
  agent.downloadLetter.and.returnValue(of(new Blob(["letter"], { type: "application/pdf" })));
  agent.downloadCvTex.and.returnValue(of(new Blob(["cv tex"], { type: "application/x-tex" })));
  agent.downloadLetterTex.and.returnValue(of(new Blob(["letter tex"], { type: "application/x-tex" })));
  agent.update.and.returnValue(of(application()));
  agent.remove.and.returnValue(of({ ok: true }));

  const component = withSanitizer
    ? new AdminCvAgentPageComponent(agent, sanitizer, i18n)
    : new AdminCvAgentPageComponent(agent, i18n);
  return { agent, i18n, sanitizer, component };
}

describe("AdminCvAgentPageComponent additional coverage", () => {
  it("loads and counts the private source corpus without remote synchronization", () => {
    const { component } = setup();

    component.loadSourceStatus();
    expect(component.sourceStatus).toEqual(sourceStatus);
    expect(component.sourceCount("historical_cv")).toBe(5);
    expect(component.sourceCount("missing")).toBe(0);
  });

  it("reports source loading errors", () => {
    const { agent, component } = setup();
    agent.sourceStatus.and.returnValue(throwError(() => new Error("status failed")));
    component.loadSourceStatus();
    expect(component.error).toBe("status failed");
  });

  it("imports a local ZIP archive into the private source corpus", () => {
    const { agent, component } = setup();
    const file = new File(["zip"], "Resume_guillaume_boileau_phd.zip", { type: "application/zip" });
    component.sourceArchiveFile = file;
    component.sourceImportDryRun = false;

    component.importSourceArchive();

    expect(agent.importSourcesZip).toHaveBeenCalledWith(file, false);
    expect(component.sourceStatus).toEqual(sourceStatus);
    expect(component.status).toContain("Archive importée");
    expect(component.status).toContain("56 faits");
    expect(component.importingSources).toBeFalse();
  });

  it("propagates source status returned by session, chat, clear, analysis and selection", () => {
    const { agent, component } = setup();
    const session = { ...emptySession, sourceStatus };
    agent.session.and.returnValue(of(session));
    component.loadSession();
    expect(component.sourceStatus).toEqual(sourceStatus);

    component.sourceStatus = { ...sourceStatus, total: 0 };
    component.chatInput = "Bonjour";
    agent.chat.and.returnValue(of(session));
    component.sendChat();
    expect(component.sourceStatus.total).toBe(6);

    component.sourceStatus = { ...sourceStatus, total: 0 };
    spyOn(window, "confirm").and.returnValue(true);
    agent.clearSession.and.returnValue(of(session));
    component.clearChat();
    expect(component.sourceStatus.total).toBe(6);

    const analyzed = application({ sourceStatus });
    component.models = [model];
    component.selectedSelector = model.selector;
    component.form.company = "Example";
    component.form.role = "Engineer";
    component.form.offerText = "x".repeat(50);
    agent.analyze.and.returnValue(of(analyzed));
    component.analyze();
    expect(component.sourceStatus.total).toBe(6);

    component.sourceStatus = { ...sourceStatus, total: 0 };
    component.select(analyzed);
    expect(component.sourceStatus.total).toBe(6);
  });

  it("creates a sanitized PDF preview and revokes it on destroy", () => {
    const { agent, sanitizer, component } = setup();
    const app = application();
    const createObjectUrl = spyOn(URL, "createObjectURL").and.returnValue("blob:preview");
    const revokeObjectUrl = spyOn(URL, "revokeObjectURL");

    component.previewCv(app);
    expect(agent.downloadCv).toHaveBeenCalledWith(app.id);
    expect(createObjectUrl).toHaveBeenCalled();
    expect(sanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith("blob:preview");
    expect(component.previewUrl).toBe("safe-preview" as unknown as SafeResourceUrl);
    expect(component.previewBusy).toBeFalse();

    component.ngOnDestroy();
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:preview");
    expect(component.previewUrl).toBeNull();
  });

  it("uses the raw object URL without a sanitizer and handles preview guards and errors", () => {
    const { agent, component } = setup(false);
    const app = application();
    spyOn(URL, "createObjectURL").and.returnValue("blob:raw");
    spyOn(URL, "revokeObjectURL");

    component.previewCv(application({ cvDownloadReady: false }));
    expect(agent.downloadCv).not.toHaveBeenCalled();

    component.previewBusy = true;
    component.previewCv(app);
    expect(agent.downloadCv).not.toHaveBeenCalled();

    component.previewBusy = false;
    component.previewCv(app);
    expect(component.previewUrl).toBe("blob:raw" as unknown as SafeResourceUrl);

    agent.downloadCv.and.returnValue(throwError(() => new Error("preview failed")));
    component.previewCv(app);
    expect(component.error).toBe("preview failed");
    expect(component.previewBusy).toBeFalse();
  });

  it("downloads CV and letter in PDF and TeX formats", () => {
    const { agent, component } = setup();
    const app = application();
    const privateComponent = component as unknown as PrivateComponent;
    const downloadBlob = spyOn(privateComponent, "downloadBlob");

    component.download(app, "cv");
    component.download(app, "letter");
    component.download(app, "cv-tex");
    component.download(app, "letter-tex");

    expect(agent.downloadCv).toHaveBeenCalledWith(app.id);
    expect(agent.downloadLetter).toHaveBeenCalledWith(app.id);
    expect(agent.downloadCvTex).toHaveBeenCalledWith(app.id);
    expect(agent.downloadLetterTex).toHaveBeenCalledWith(app.id);
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-CV.pdf");
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-lettre.pdf");
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-CV.tex");
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-lettre.tex");
  });

  it("prefers nested API error messages", () => {
    const { component } = setup();
    const privateComponent = component as unknown as PrivateComponent;

    expect(privateComponent.errorMessage({ error: { message: "API detail" } }, "loadError")).toBe("API detail");
  });
});
