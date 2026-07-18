import { of, Subject, throwError } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import {
  CvAgentService,
  CvAgentSessionDto,
  CvApplicationDto,
  CvApplicationStatus
} from "./cv-agent.service";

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
    model: "test-model",
    analysis: {
      keywords: ["typescript"],
      requiredSkills: ["TypeScript"],
      strengths: ["TypeScript"],
      gaps: [],
      recommendations: ["Rester factuel"]
    },
    targetedCv: {
      title: "Ingénieur logiciel",
      summary: "Résumé",
      skills: ["TypeScript"],
      experiences: []
    },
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

type PrivateComponent = {
  downloadBlob(blob: Blob, filename: string): void;
  slug(value: string): string;
  errorMessage(error: unknown, fallback: "loadError"): string;
};

describe("AdminCvAgentPageComponent", () => {
  let cvAgent: jasmine.SpyObj<CvAgentService>;
  let i18n: jasmine.SpyObj<I18nService>;
  let component: AdminCvAgentPageComponent;

  beforeEach(() => {
    cvAgent = jasmine.createSpyObj<CvAgentService>("CvAgentService", [
      "list",
      "session",
      "chat",
      "clearSession",
      "generate",
      "proposePublicProfile",
      "applyPublicProfile",
      "downloadCv",
      "downloadLetter",
      "update",
      "remove"
    ]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["getLocale", "t"]);
    i18n.getLocale.and.returnValue("fr");
    i18n.t.and.callFake((key: string) => key);

    cvAgent.list.and.returnValue(of([]));
    cvAgent.session.and.returnValue(of(emptySession));
    cvAgent.chat.and.returnValue(of(emptySession));
    cvAgent.clearSession.and.returnValue(of(emptySession));
    cvAgent.generate.and.returnValue(of(application()));
    cvAgent.proposePublicProfile.and.returnValue(of(emptySession));
    cvAgent.applyPublicProfile.and.returnValue(of({ ok: true, profile: {} }));
    cvAgent.downloadCv.and.returnValue(of(new Blob(["cv"])));
    cvAgent.downloadLetter.and.returnValue(of(new Blob(["letter"])));
    cvAgent.update.and.returnValue(of(application()));
    cvAgent.remove.and.returnValue(of({ ok: true }));

    component = new AdminCvAgentPageComponent(cvAgent, i18n);
  });

  it("loads applications and the session on initialization", () => {
    const first = application();
    cvAgent.list.and.returnValue(of([first]));
    const session = { ...emptySession, messages: [{ role: "user" as const, content: "Bonjour", createdAt: "2026" }] };
    cvAgent.session.and.returnValue(of(session));

    component.ngOnInit();

    expect(component.applications).toEqual([first]);
    expect(component.selectedId).toBe(first.id);
    expect(component.loading).toBeFalse();
    expect(component.session).toEqual(session);
  });

  it("keeps an existing selection and supports an empty list", () => {
    component.selectedId = "existing";
    cvAgent.list.and.returnValue(of([application()]));
    component.load();
    expect(component.selectedId).toBe("existing");

    cvAgent.list.and.returnValue(of([]));
    component.load();
    expect(component.applications).toEqual([]);
  });

  it("handles application and session loading errors", () => {
    cvAgent.list.and.returnValue(throwError(() => new Error("list failed")));
    component.load();
    expect(component.error).toBe("list failed");
    expect(component.loading).toBeFalse();

    cvAgent.session.and.returnValue(throwError(() => ({ status: 500 })));
    component.loadSession();
    expect(component.error).toBe("Impossible de charger l’agent CV.");
  });

  it("computes the selected application and generation validity", () => {
    component.applications = [application()];
    component.selectedId = "app-1";
    expect(component.selected?.id).toBe("app-1");
    component.selectedId = "missing";
    expect(component.selected).toBeUndefined();

    component.form = { company: "", role: "Engineer", offerUrl: "", offerText: "x".repeat(50), language: "fr" };
    expect(component.canGenerate).toBeFalse();
    component.form.company = "Example";
    component.form.role = "";
    expect(component.canGenerate).toBeFalse();
    component.form.role = "Engineer";
    component.form.offerText = "short";
    expect(component.canGenerate).toBeFalse();
    component.form.offerText = "x".repeat(50);
    component.generating = true;
    expect(component.canGenerate).toBeFalse();
    component.generating = false;
    expect(component.canGenerate).toBeTrue();
  });

  it("translates labels, parameters and every status", () => {
    expect(component.t("deleteConfirm", { role: "Engineer", company: "Example" })).toContain("Engineer");
    const statuses: CvApplicationStatus[] = ["draft", "generated", "reviewed", "sent", "archived"];
    expect(statuses.map((status) => component.statusText(status))).toEqual([
      "Brouillon",
      "Générée",
      "Relue",
      "Envoyée",
      "Archivée"
    ]);
  });

  it("does not send an empty chat message or send while busy", () => {
    component.sendChat();
    expect(cvAgent.chat).not.toHaveBeenCalled();

    component.chatInput = "Message";
    component.chatBusy = true;
    component.sendChat();
    expect(cvAgent.chat).not.toHaveBeenCalled();
  });

  it("sends a trimmed chat message and stores the returned session", () => {
    const session = { ...emptySession, messages: [{ role: "assistant" as const, content: "Réponse", createdAt: "2026" }] };
    cvAgent.chat.and.returnValue(of(session));
    component.chatInput = "  Bonjour  ";
    component.error = "old";
    component.status = "old";

    component.sendChat();

    expect(cvAgent.chat).toHaveBeenCalledWith("Bonjour");
    expect(component.session).toEqual(session);
    expect(component.chatInput).toBe("");
    expect(component.chatBusy).toBeFalse();
    expect(component.error).toBe("");
    expect(component.status).toBe("");
  });

  it("handles a chat error", () => {
    cvAgent.chat.and.returnValue(throwError(() => new Error("chat failed")));
    component.chatInput = "Bonjour";
    component.sendChat();
    expect(component.error).toBe("chat failed");
    expect(component.chatBusy).toBeFalse();
  });

  it("cancels, clears, and handles errors while clearing chat", () => {
    const confirm = spyOn(window, "confirm");
    confirm.and.returnValue(false);
    component.clearChat();
    expect(cvAgent.clearSession).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.session = { ...emptySession, messages: [{ role: "user", content: "x", createdAt: "2026" }] };
    component.clearChat();
    expect(component.session).toEqual(emptySession);
    expect(component.status).toBe("Conversation effacée.");

    cvAgent.clearSession.and.returnValue(throwError(() => new Error("clear failed")));
    component.clearChat();
    expect(component.error).toBe("clear failed");
    expect(component.chatBusy).toBeFalse();
  });

  it("does not generate an incomplete application", () => {
    component.generate();
    expect(cvAgent.generate).not.toHaveBeenCalled();
  });

  it("generates a trimmed application, removes a duplicate and resets the form", () => {
    const generated = application("app-1");
    component.applications = [application("app-1", { company: "Old" }), application("app-2")];
    component.form = {
      company: " Example ",
      role: " Engineer ",
      offerUrl: " ",
      offerText: ` ${"x".repeat(50)} `,
      language: "en"
    };
    cvAgent.generate.and.returnValue(of(generated));

    component.generate();

    expect(cvAgent.generate).toHaveBeenCalledWith({
      company: "Example",
      role: "Engineer",
      offerUrl: undefined,
      offerText: "x".repeat(50),
      language: "en"
    });
    expect(component.applications.map((item) => item.id)).toEqual(["app-1", "app-2"]);
    expect(component.selectedId).toBe("app-1");
    expect(component.form).toEqual({ company: "", role: "", offerUrl: "", offerText: "", language: "fr" });
    expect(component.status).toBe("Le CV AltaCV et la lettre ont été générés.");
    expect(component.generating).toBeFalse();
  });

  it("passes an optional offer URL and handles generation errors", () => {
    component.form = {
      company: "Example",
      role: "Engineer",
      offerUrl: " https://example.test/job ",
      offerText: "x".repeat(50),
      language: "fr"
    };
    component.generate();
    expect(cvAgent.generate).toHaveBeenCalledWith(expect.objectContaining({ offerUrl: "https://example.test/job" }));

    cvAgent.generate.and.returnValue(throwError(() => new Error("generation failed")));
    component.generate();
    expect(component.error).toBe("generation failed");
    expect(component.generating).toBeFalse();
  });

  it("selects an application and clears previous feedback", () => {
    component.error = "error";
    component.status = "status";
    component.select(application("app-2"));
    expect(component.selectedId).toBe("app-2");
    expect(component.error).toBe("");
    expect(component.status).toBe("");
  });

  it("guards, saves, and handles errors when updating follow-up", () => {
    component.updateSelected();
    expect(cvAgent.update).not.toHaveBeenCalled();

    const first = application("app-1");
    const second = application("app-2");
    component.applications = [first, second];
    component.selectedId = "app-1";
    component.saving = true;
    component.updateSelected();
    expect(cvAgent.update).not.toHaveBeenCalled();

    component.saving = false;
    const updated = application("app-1", { status: "reviewed", notes: "Relue" });
    cvAgent.update.and.returnValue(of(updated));
    component.updateSelected();
    expect(cvAgent.update).toHaveBeenCalledWith("app-1", { status: "generated", notes: "" });
    expect(component.applications).toEqual([updated, second]);
    expect(component.status).toBe("Candidature mise à jour.");

    cvAgent.update.and.returnValue(throwError(() => new Error("update failed")));
    component.updateSelected();
    expect(component.error).toBe("update failed");
    expect(component.saving).toBeFalse();
  });

  it("guards downloads and downloads both document kinds", () => {
    const app = application();
    const privateComponent = component as unknown as PrivateComponent;
    const downloadBlob = spyOn(privateComponent, "downloadBlob");

    component.downloading = "cv";
    component.download(app, "cv");
    expect(cvAgent.downloadCv).not.toHaveBeenCalled();

    component.downloading = "";
    component.download(app, "cv");
    expect(cvAgent.downloadCv).toHaveBeenCalledWith(app.id);
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-CV.pdf");

    component.download(app, "letter");
    expect(cvAgent.downloadLetter).toHaveBeenCalledWith(app.id);
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-lettre.pdf");
    expect(component.downloading).toBe("");
  });

  it("handles a download error", () => {
    cvAgent.downloadCv.and.returnValue(throwError(() => new Error("download failed")));
    component.download(application(), "cv");
    expect(component.error).toBe("download failed");
    expect(component.downloading).toBe("");
  });

  it("creates and revokes a browser download URL", () => {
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

  it("guards public proposals, uses instructions or chat, and handles errors", () => {
    component.proposePublicProfile();
    expect(cvAgent.proposePublicProfile).not.toHaveBeenCalled();

    component.publicBusy = true;
    component.publicInstruction = "Actualise";
    component.proposePublicProfile();
    expect(cvAgent.proposePublicProfile).not.toHaveBeenCalled();

    component.publicBusy = false;
    const proposed = { ...emptySession, pendingPublicProfile: { identity: {} }, pendingPublicProfileSummary: "Résumé" };
    cvAgent.proposePublicProfile.and.returnValue(of(proposed));
    component.publicInstruction = "  Actualise le titre  ";
    component.proposePublicProfile();
    expect(cvAgent.proposePublicProfile).toHaveBeenCalledWith("Actualise le titre");
    expect(component.session).toEqual(proposed);
    expect(component.status).toBe("La proposition de mise à jour du CV public est prête.");

    cvAgent.proposePublicProfile.calls.reset();
    component.publicInstruction = "";
    component.session = { ...emptySession, messages: [{ role: "user", content: "Nouveau poste", createdAt: "2026" }] };
    component.proposePublicProfile();
    expect(cvAgent.proposePublicProfile).toHaveBeenCalledWith("");

    cvAgent.proposePublicProfile.and.returnValue(throwError(() => new Error("proposal failed")));
    component.proposePublicProfile();
    expect(component.error).toBe("proposal failed");
    expect(component.publicBusy).toBeFalse();
  });

  it("guards, cancels, applies, and handles public profile errors", () => {
    const confirm = spyOn(window, "confirm");
    component.applyPublicProfile();
    expect(cvAgent.applyPublicProfile).not.toHaveBeenCalled();

    component.session = { ...emptySession, pendingPublicProfile: { identity: {} }, pendingPublicProfileSummary: "Résumé" };
    component.publicBusy = true;
    component.applyPublicProfile();
    expect(cvAgent.applyPublicProfile).not.toHaveBeenCalled();

    component.publicBusy = false;
    confirm.and.returnValue(false);
    component.applyPublicProfile();
    expect(cvAgent.applyPublicProfile).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.publicInstruction = "Actualise";
    component.applyPublicProfile();
    expect(component.session.pendingPublicProfile).toBeNull();
    expect(component.publicInstruction).toBe("");
    expect(component.status).toBe("Le CV public général a été mis à jour sans modification de son apparence.");

    component.session = { ...emptySession, pendingPublicProfile: { identity: {} }, pendingPublicProfileSummary: "" };
    cvAgent.applyPublicProfile.and.returnValue(throwError(() => new Error("apply failed")));
    component.applyPublicProfile();
    expect(component.error).toBe("apply failed");
    expect(component.publicBusy).toBeFalse();
  });

  it("cancels, removes, selects the next item, and handles removal errors", () => {
    const confirm = spyOn(window, "confirm");
    const first = application("app-1");
    const second = application("app-2");
    component.applications = [first, second];
    component.selectedId = first.id;

    confirm.and.returnValue(false);
    component.remove(first);
    expect(cvAgent.remove).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.remove(first);
    expect(component.applications).toEqual([second]);
    expect(component.selectedId).toBe(second.id);
    expect(component.status).toBe("Candidature supprimée.");

    component.remove(second);
    expect(component.applications).toEqual([]);
    expect(component.selectedId).toBe("");

    component.applications = [first];
    cvAgent.remove.and.returnValue(throwError(() => new Error("delete failed")));
    component.remove(first);
    expect(component.error).toBe("delete failed");
  });

  it("returns tracking identifiers, safe slugs, and fallback errors", () => {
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

  it("keeps busy states until asynchronous responses arrive", () => {
    const chatResponse = new Subject<CvAgentSessionDto>();
    cvAgent.chat.and.returnValue(chatResponse);
    component.chatInput = "Bonjour";
    component.sendChat();
    expect(component.chatBusy).toBeTrue();
    chatResponse.next(emptySession);
    chatResponse.complete();
    expect(component.chatBusy).toBeFalse();
  });
});
