import { of, Subject, throwError } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import { CvAgentService, CvAgentSessionDto, CvApplicationDto, CvApplicationStatus } from "./cv-agent.service";

const emptySession: CvAgentSessionDto = {
  messages: [],
  pendingPublicProfileSummary: "",
  pendingPublicProfile: null
};

function application(id = "app-1", overrides: Partial<CvApplicationDto> = {}): CvApplicationDto {
  return {
    id,
    company: "Example",
    role: "Engineer",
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

describe("AdminCvAgentPageComponent loading and generation", () => {
  it("loads applications and the private session", () => {
    const { agent, component } = setup();
    const first = application();
    const session = { ...emptySession, messages: [{ role: "user" as const, content: "Bonjour", createdAt: "2026" }] };
    agent.list.and.returnValue(of([first]));
    agent.session.and.returnValue(of(session));

    component.ngOnInit();

    expect(component.applications).toEqual([first]);
    expect(component.selectedId).toBe(first.id);
    expect(component.loading).toBeFalse();
    expect(component.session).toEqual(session);
  });

  it("keeps an existing selection and accepts an empty list", () => {
    const { agent, component } = setup();
    component.selectedId = "existing";
    agent.list.and.returnValue(of([application()]));
    component.load();
    expect(component.selectedId).toBe("existing");

    agent.list.and.returnValue(of([]));
    component.load();
    expect(component.applications).toEqual([]);
  });

  it("reports list and session loading errors", () => {
    const { agent, component } = setup();
    agent.list.and.returnValue(throwError(() => new Error("list failed")));
    component.load();
    expect(component.error).toBe("list failed");
    expect(component.loading).toBeFalse();

    agent.session.and.returnValue(throwError(() => ({ status: 500 })));
    component.loadSession();
    expect(component.error).toBe("Impossible de charger l’agent CV.");
  });

  it("computes selection and every generation validity branch", () => {
    const { component } = setup();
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

  it("translates parameters and all statuses", () => {
    const { component } = setup();
    expect(component.t("deleteConfirm", { role: "Engineer", company: "Example" })).toContain("Engineer");
    const statuses: CvApplicationStatus[] = ["draft", "generated", "reviewed", "sent", "archived"];
    expect(statuses.map((status) => component.statusText(status))).toEqual([
      "Brouillon", "Générée", "Relue", "Envoyée", "Archivée"
    ]);
  });

  it("guards chat submission and stores a successful response", () => {
    const { agent, component } = setup();
    component.sendChat();
    expect(agent.chat).not.toHaveBeenCalled();

    component.chatInput = "Message";
    component.chatBusy = true;
    component.sendChat();
    expect(agent.chat).not.toHaveBeenCalled();

    const session = { ...emptySession, messages: [{ role: "assistant" as const, content: "Réponse", createdAt: "2026" }] };
    agent.chat.and.returnValue(of(session));
    component.chatBusy = false;
    component.chatInput = "  Bonjour  ";
    component.error = "old";
    component.status = "old";
    component.sendChat();

    expect(agent.chat).toHaveBeenCalledWith("Bonjour");
    expect(component.session).toEqual(session);
    expect(component.chatInput).toBe("");
    expect(component.chatBusy).toBeFalse();
    expect(component.error).toBe("");
    expect(component.status).toBe("");
  });

  it("keeps the chat busy until an asynchronous reply arrives and handles errors", () => {
    const { agent, component } = setup();
    const response = new Subject<CvAgentSessionDto>();
    agent.chat.and.returnValue(response);
    component.chatInput = "Bonjour";
    component.sendChat();
    expect(component.chatBusy).toBeTrue();
    response.next(emptySession);
    response.complete();
    expect(component.chatBusy).toBeFalse();

    agent.chat.and.returnValue(throwError(() => new Error("chat failed")));
    component.chatInput = "Encore";
    component.sendChat();
    expect(component.error).toBe("chat failed");
    expect(component.chatBusy).toBeFalse();
  });

  it("cancels, clears, and reports failures while clearing chat", () => {
    const { agent, component } = setup();
    const confirm = spyOn(window, "confirm");
    confirm.and.returnValue(false);
    component.clearChat();
    expect(agent.clearSession).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.session = { ...emptySession, messages: [{ role: "user", content: "x", createdAt: "2026" }] };
    component.clearChat();
    expect(component.session).toEqual(emptySession);
    expect(component.status).toBe("Conversation effacée.");

    agent.clearSession.and.returnValue(throwError(() => new Error("clear failed")));
    component.clearChat();
    expect(component.error).toBe("clear failed");
    expect(component.chatBusy).toBeFalse();
  });

  it("guards incomplete generation and creates a trimmed application", () => {
    const { agent, component } = setup();
    component.generate();
    expect(agent.generate).not.toHaveBeenCalled();

    const generated = application("app-1");
    component.applications = [application("app-1", { company: "Old" }), application("app-2")];
    component.form = {
      company: " Example ",
      role: " Engineer ",
      offerUrl: " ",
      offerText: ` ${"x".repeat(50)} `,
      language: "en"
    };
    agent.generate.and.returnValue(of(generated));
    component.generate();

    expect(agent.generate).toHaveBeenCalledWith({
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
  });

  it("passes a URL, handles generation errors, and selects a result", () => {
    const { agent, component } = setup();
    const validForm = {
      company: "Example",
      role: "Engineer",
      offerUrl: " https://example.test/job ",
      offerText: "x".repeat(50),
      language: "fr"
    };
    component.form = { ...validForm };
    component.generate();
    expect(agent.generate).toHaveBeenCalledWith(jasmine.objectContaining({ offerUrl: "https://example.test/job" }));

    agent.generate.and.returnValue(throwError(() => new Error("generation failed")));
    component.form = { ...validForm };
    component.generate();
    expect(component.error).toBe("generation failed");
    expect(component.generating).toBeFalse();

    component.error = "old";
    component.status = "old";
    component.select(application("app-2"));
    expect(component.selectedId).toBe("app-2");
    expect(component.error).toBe("");
    expect(component.status).toBe("");
  });
});
