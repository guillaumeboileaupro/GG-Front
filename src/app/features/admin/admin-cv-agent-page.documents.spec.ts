import { of, throwError } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import { CvAgentService, CvAgentSessionDto, CvApplicationDto } from "./cv-agent.service";

const emptySession: CvAgentSessionDto = {
  messages: [],
  pendingPublicProfileSummary: "",
  pendingPublicProfile: null
};

function application(id = "app-1", overrides: Partial<CvApplicationDto> = {}): CvApplicationDto {
  return {
    id,
    company: "Éxample SAS",
    role: "Ingénieur logiciel",
    offerUrl: "",
    offerText: "Offre complète",
    language: "fr",
    status: "generated",
    engine: "llm",
    model: "model",
    analysis: { keywords: [], requiredSkills: [], strengths: [], gaps: [], recommendations: [] },
    targetedCv: { title: "Engineer", summary: "Résumé", skills: [], experiences: [] },
    coverLetter: "Lettre",
    templateName: "AltaCV",
    cvDownloadReady: true,
    letterDownloadReady: true,
    notes: "",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-02",
    ...overrides
  };
}

function setup() {
  const agent = jasmine.createSpyObj<CvAgentService>("CvAgentService", [
    "list", "session", "chat", "clearSession", "generate", "proposePublicProfile",
    "applyPublicProfile", "downloadCv", "downloadLetter", "update", "remove"
  ]);
  const i18n = jasmine.createSpyObj<I18nService>("I18nService", ["getLocale", "t"]);
  i18n.getLocale.and.returnValue("fr");
  i18n.t.and.callFake((key: string) => key);
  agent.list.and.returnValue(of([]));
  agent.session.and.returnValue(of(emptySession));
  agent.chat.and.returnValue(of(emptySession));
  agent.clearSession.and.returnValue(of(emptySession));
  agent.generate.and.returnValue(of(application()));
  agent.proposePublicProfile.and.returnValue(of(emptySession));
  agent.applyPublicProfile.and.returnValue(of({ ok: true, profile: {} }));
  agent.downloadCv.and.returnValue(of(new Blob(["cv"])));
  agent.downloadLetter.and.returnValue(of(new Blob(["letter"])));
  agent.update.and.returnValue(of(application()));
  agent.remove.and.returnValue(of({ ok: true }));
  return { agent, component: new AdminCvAgentPageComponent(agent, i18n) };
}

type PrivateComponent = {
  downloadBlob(blob: Blob, filename: string): void;
  slug(value: string): string;
  errorMessage(error: unknown, fallback: "loadError"): string;
};

describe("AdminCvAgentPageComponent documents and follow-up", () => {
  it("guards, saves, and reports follow-up errors", () => {
    const { agent, component } = setup();
    component.updateSelected();
    expect(agent.update).not.toHaveBeenCalled();

    const first = application("app-1");
    const second = application("app-2");
    component.applications = [first, second];
    component.selectedId = first.id;
    component.saving = true;
    component.updateSelected();
    expect(agent.update).not.toHaveBeenCalled();

    component.saving = false;
    const updated = application("app-1", { status: "reviewed", notes: "Relue" });
    agent.update.and.returnValue(of(updated));
    component.updateSelected();
    expect(agent.update).toHaveBeenCalledWith("app-1", { status: "generated", notes: "" });
    expect(component.applications).toEqual([updated, second]);
    expect(component.status).toBe("Candidature mise à jour.");
    expect(component.saving).toBeFalse();

    agent.update.and.returnValue(throwError(() => new Error("update failed")));
    component.updateSelected();
    expect(component.error).toBe("update failed");
    expect(component.saving).toBeFalse();
  });

  it("guards downloads and downloads the CV and letter", () => {
    const { agent, component } = setup();
    const app = application();
    const privateComponent = component as unknown as PrivateComponent;
    const downloadBlob = spyOn(privateComponent, "downloadBlob");

    component.downloading = "cv";
    component.download(app, "cv");
    expect(agent.downloadCv).not.toHaveBeenCalled();

    component.downloading = "";
    component.download(app, "cv");
    expect(agent.downloadCv).toHaveBeenCalledWith(app.id);
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-CV.pdf");

    component.download(app, "letter");
    expect(agent.downloadLetter).toHaveBeenCalledWith(app.id);
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-lettre.pdf");
    expect(component.downloading).toBe("");
  });

  it("reports a download error", () => {
    const { agent, component } = setup();
    agent.downloadCv.and.returnValue(throwError(() => new Error("download failed")));
    component.download(application(), "cv");
    expect(component.error).toBe("download failed");
    expect(component.downloading).toBe("");
  });

  it("creates and revokes a browser download URL", () => {
    const { component } = setup();
    const anchor = document.createElement("a");
    const click = spyOn(anchor, "click");
    spyOn(document, "createElement").and.returnValue(anchor);
    spyOn(URL, "createObjectURL").and.returnValue("blob:test");
    const revoke = spyOn(URL, "revokeObjectURL");

    (component as unknown as PrivateComponent).downloadBlob(new Blob(["pdf"]), "file.pdf");

    expect(anchor.href).toContain("blob:test");
    expect(anchor.download).toBe("file.pdf");
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:test");
  });

  it("cancels deletion, removes items, and selects the next item", () => {
    const { agent, component } = setup();
    const confirm = spyOn(window, "confirm");
    const first = application("app-1");
    const second = application("app-2");
    component.applications = [first, second];
    component.selectedId = first.id;

    confirm.and.returnValue(false);
    component.remove(first);
    expect(agent.remove).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.remove(first);
    expect(component.applications).toEqual([second]);
    expect(component.selectedId).toBe(second.id);
    expect(component.status).toBe("Candidature supprimée.");

    component.remove(second);
    expect(component.applications).toEqual([]);
    expect(component.selectedId).toBe("");
  });

  it("reports deletion failures", () => {
    const { agent, component } = setup();
    spyOn(window, "confirm").and.returnValue(true);
    agent.remove.and.returnValue(throwError(() => new Error("delete failed")));
    component.remove(application());
    expect(component.error).toBe("delete failed");
  });

  it("returns tracking keys, slugs, and fallback errors", () => {
    const { component } = setup();
    const app = application();
    expect(component.trackByApplicationId(4, app)).toBe(app.id);
    expect(component.trackByMessage(7)).toBe(7);

    const privateComponent = component as unknown as PrivateComponent;
    expect(privateComponent.slug(" Éxample SAS ")).toBe("example-sas");
    expect(privateComponent.slug("---")).toBe("document");
    expect(privateComponent.errorMessage(new Error("specific"), "loadError")).toBe("specific");
    expect(privateComponent.errorMessage(new Error(""), "loadError")).toBe("Impossible de charger l’agent CV.");
    expect(privateComponent.errorMessage({ status: 500 }, "loadError")).toBe("Impossible de charger l’agent CV.");
  });
});
