import { of, Subject, throwError } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import {
  CvAgentModelOption,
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

const configuredModel: CvAgentModelOption = {
  selector: "gemini:gemini-3.5-flash",
  provider: "gemini",
  model: "gemini-3.5-flash",
  label: "Gemini 3.5 Flash",
  key_env: "GEMINI_API_KEY",
  configured: true,
  free: true,
  recommended: true,
  experimental: false,
  note: "Recommandé"
};

function application(id = "app-1", overrides: Partial<CvApplicationDto> = {}): CvApplicationDto {
  return {
    id,
    agentRunId: "run-1",
    company: "Éxample SAS",
    role: "Ingénieur logiciel",
    offerUrl: "",
    offerText: "Offre complète",
    cvLang: "fr",
    letterLang: "fr",
    includeLetter: true,
    selector: configuredModel.selector,
    variant: "auto",
    status: "draft",
    engine: "cv-repository",
    model: configuredModel.selector,
    analysis: {
      keywords: ["python"],
      requiredSkills: ["radar"],
      strengths: ["Python"],
      gaps: ["Radar métier"],
      recommendations: ["Candidater"]
    },
    targetedCv: {
      title: "Ingénieur logiciel",
      summary: "Résumé",
      skills: ["Python"],
      experiences: []
    },
    questions: [
      {
        source: "llm",
        question: "As-tu travaillé sur du radar ?",
        rationale: "Cette réponse change le match."
      }
    ],
    coverLetter: "",
    templateName: "AltaCV",
    cvDownloadReady: false,
    letterDownloadReady: false,
    notes: "",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-02",
    ...overrides
  };
}

type PrivateComponent = {
  upsert(value: CvApplicationDto): void;
  clearFeedback(): void;
  emptySession(): CvAgentSessionDto;
  emptyForm(): unknown;
  downloadBlob(blob: Blob, filename: string): void;
  slug(value: string): string;
  errorMessage(error: unknown, fallback: "loadError"): string;
};

function setup() {
  const agent = jasmine.createSpyObj<CvAgentService>("CvAgentService", [
    "models",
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
    "update",
    "remove"
  ]);
  const i18n = jasmine.createSpyObj<I18nService>("I18nService", ["getLocale", "t"]);
  i18n.getLocale.and.returnValue("fr");
  i18n.t.and.callFake((key: string) => key);
  agent.models.and.returnValue(of({ active_selector: configuredModel.selector, options: [configuredModel] }));
  agent.list.and.returnValue(of([]));
  agent.session.and.returnValue(of(emptySession));
  agent.chat.and.returnValue(of(emptySession));
  agent.clearSession.and.returnValue(of(emptySession));
  agent.analyze.and.returnValue(of(application()));
  agent.answer.and.returnValue(of(application()));
  agent.generate.and.returnValue(of(application("app-1", { status: "generated", cvDownloadReady: true })));
  agent.revise.and.returnValue(of(application("app-1", { status: "generated", cvDownloadReady: true })));
  agent.proposePublicProfile.and.returnValue(of(emptySession));
  agent.applyPublicProfile.and.returnValue(of({ ok: true, profile: {} }));
  agent.downloadCv.and.returnValue(of(new Blob(["cv"])));
  agent.downloadLetter.and.returnValue(of(new Blob(["letter"])));
  agent.update.and.returnValue(of(application()));
  agent.remove.and.returnValue(of({ ok: true }));
  const component = new AdminCvAgentPageComponent(agent, i18n);
  return { agent, i18n, component };
}

describe("AdminCvAgentPageComponent", () => {
  it("loads models, applications and chat on initialization", () => {
    const { agent, component } = setup();
    const first = application();
    const session = { ...emptySession, messages: [{ role: "user" as const, content: "Bonjour", createdAt: "2026" }] };
    agent.list.and.returnValue(of([first]));
    agent.session.and.returnValue(of(session));

    component.ngOnInit();

    expect(component.models).toEqual([configuredModel]);
    expect(component.selectedSelector).toBe(configuredModel.selector);
    expect(component.applications).toEqual([first]);
    expect(component.selected?.id).toBe(first.id);
    expect(component.session).toEqual(session);
    expect(component.loading).toBeFalse();
  });

  it("selects the configured active, recommended, first configured, active fallback, then first model", () => {
    const { agent, component } = setup();
    const missing = { ...configuredModel, selector: "missing", configured: false, recommended: false };
    const configured = { ...configuredModel, selector: "configured", recommended: false };
    agent.models.and.returnValues(
      of({ active_selector: "configured", options: [missing, configured] }),
      of({ active_selector: "missing", options: [missing, configuredModel] }),
      of({ active_selector: "missing", options: [missing, configured] }),
      of({ active_selector: "missing", options: [missing] }),
      of({ active_selector: "other", options: [missing] }),
      of({ active_selector: "", options: [] })
    );

    component.loadModels();
    expect(component.selectedSelector).toBe("configured");
    component.loadModels();
    expect(component.selectedSelector).toBe(configuredModel.selector);
    component.loadModels();
    expect(component.selectedSelector).toBe("configured");
    component.loadModels();
    expect(component.selectedSelector).toBe("missing");
    component.loadModels();
    expect(component.selectedSelector).toBe("missing");
    component.loadModels();
    expect(component.selectedSelector).toBe("");
  });

  it("reports model, list and session loading errors", () => {
    const { agent, component } = setup();
    agent.models.and.returnValue(throwError(() => new Error("models failed")));
    component.loadModels();
    expect(component.error).toBe("models failed");

    agent.list.and.returnValue(throwError(() => new Error("list failed")));
    component.load();
    expect(component.error).toBe("list failed");
    expect(component.loading).toBeFalse();

    agent.session.and.returnValue(throwError(() => ({ status: 500 })));
    component.loadSession();
    expect(component.error).toBe("Impossible de charger l’agent CV.");
  });

  it("computes model and analysis validity", () => {
    const { component } = setup();
    component.models = [configuredModel];
    component.selectedSelector = configuredModel.selector;
    component.form.company = "Example";
    component.form.role = "Engineer";
    component.form.offerText = "x".repeat(50);
    expect(component.selectedModel).toEqual(configuredModel);
    expect(component.canAnalyze).toBeTrue();

    component.form.company = "";
    expect(component.canAnalyze).toBeFalse();
    component.form.company = "Example";
    component.form.role = "";
    expect(component.canAnalyze).toBeFalse();
    component.form.role = "Engineer";
    component.form.offerText = "court";
    expect(component.canAnalyze).toBeFalse();
    component.form.offerText = "x".repeat(50);
    component.analyzing = true;
    expect(component.canAnalyze).toBeFalse();
    component.analyzing = false;
    component.models = [{ ...configuredModel, configured: false }];
    expect(component.canAnalyze).toBeFalse();
    component.selectedSelector = "unknown";
    expect(component.selectedModel).toBeUndefined();
  });

  it("translates all status labels and question keys", () => {
    const { component } = setup();
    const statuses: CvApplicationStatus[] = ["draft", "generated", "reviewed", "sent", "archived"];
    expect(statuses.map((status) => component.statusText(status))).toEqual([
      "Analyse en cours",
      "Générée",
      "Relue",
      "Envoyée",
      "Archivée"
    ]);
    expect(component.questionKey({ source: "llm", question: "Question" })).toBe("llm:Question");
    expect(component.questionKey({ source: "deterministic", questionId: 3, question: "Question" })).toBe("deterministic:3");
  });

  it("guards chat and sends it with model and active run", () => {
    const { agent, component } = setup();
    component.sendChat();
    expect(agent.chat).not.toHaveBeenCalled();

    component.chatInput = "Message";
    component.chatBusy = true;
    component.sendChat();
    expect(agent.chat).not.toHaveBeenCalled();

    component.chatBusy = false;
    component.selectedSelector = configuredModel.selector;
    component.applications = [application()];
    component.selectedId = "app-1";
    component.chatInput = "  Bonjour  ";
    component.sendChat();
    expect(agent.chat).toHaveBeenCalledWith("Bonjour", configuredModel.selector, "run-1");
    expect(component.chatInput).toBe("");
    expect(component.chatBusy).toBeFalse();
  });

  it("keeps chat busy for async responses and handles chat errors", () => {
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

  it("cancels, clears and reports clear-chat failures", () => {
    const { agent, component } = setup();
    const confirm = spyOn(window, "confirm");
    confirm.and.returnValue(false);
    component.clearChat();
    expect(agent.clearSession).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.clearChat();
    expect(component.status).toBe("Conversation effacée.");

    agent.clearSession.and.returnValue(throwError(() => new Error("clear failed")));
    component.clearChat();
    expect(component.error).toBe("clear failed");
    expect(component.chatBusy).toBeFalse();
  });

  it("guards analysis, sends trimmed inputs and selects the result", () => {
    const { agent, component } = setup();
    component.analyze();
    expect(agent.analyze).not.toHaveBeenCalled();

    component.models = [configuredModel];
    component.selectedSelector = configuredModel.selector;
    component.form = {
      company: " Example ",
      role: " Engineer ",
      offerUrl: " https://example.test/job ",
      offerText: ` ${"x".repeat(50)} `,
      cvLang: "en",
      letterLang: "fr",
      includeLetter: false,
      variant: "auto"
    };
    component.analyze();

    expect(agent.analyze).toHaveBeenCalledWith({
      company: "Example",
      role: "Engineer",
      offerUrl: "https://example.test/job",
      offerText: "x".repeat(50),
      selector: configuredModel.selector,
      variant: "auto",
      cvLang: "en",
      includeLetter: false,
      letterLang: "fr"
    });
    expect(component.selectedId).toBe("app-1");
    expect(component.form.company).toBe("");
    expect(component.status).toContain("analysée");
  });

  it("omits an empty offer URL and handles analysis errors", () => {
    const { agent, component } = setup();
    component.models = [configuredModel];
    component.selectedSelector = configuredModel.selector;
    component.form.company = "Example";
    component.form.role = "Engineer";
    component.form.offerText = "x".repeat(50);
    component.analyze();
    expect(agent.analyze).toHaveBeenCalledWith(jasmine.objectContaining({ offerUrl: undefined }));

    agent.analyze.and.returnValue(throwError(() => new Error("analysis failed")));
    component.form.company = "Example";
    component.form.role = "Engineer";
    component.form.offerText = "x".repeat(50);
    component.analyze();
    expect(component.error).toBe("analysis failed");
    expect(component.analyzing).toBeFalse();
  });

  it("guards answers, sends only non-empty replies and recalculates", () => {
    const { agent, component } = setup();
    component.answerSelected();
    expect(agent.answer).not.toHaveBeenCalled();

    const app = application("app-1", {
      questions: [
        { source: "deterministic", questionId: 2, question: "Q1", rationale: "R1" },
        { source: "llm", question: "Q2", rationale: "R2" }
      ]
    });
    component.applications = [app];
    component.select(app);
    component.answerSelected();
    expect(agent.answer).not.toHaveBeenCalled();
    expect(component.hasAnsweredQuestions).toBeFalse();

    component.questionAnswers["deterministic:2"] = "  Réponse 1 ";
    component.questionAnswers["llm:Q2"] = " ";
    expect(component.hasAnsweredQuestions).toBeTrue();
    component.answerSelected();
    expect(agent.answer).toHaveBeenCalledWith("app-1", [{ questionId: 2, question: "Q1", answer: "Réponse 1" }], configuredModel.selector);
    expect(component.status).toContain("mémorisées");
  });

  it("handles answer failures and busy guards", () => {
    const { agent, component } = setup();
    const app = application();
    component.applications = [app];
    component.select(app);
    component.questionAnswers["llm:As-tu travaillé sur du radar ?"] = "Oui";
    component.answering = true;
    component.answerSelected();
    expect(agent.answer).not.toHaveBeenCalled();

    component.answering = false;
    agent.answer.and.returnValue(throwError(() => new Error("answer failed")));
    component.answerSelected();
    expect(component.error).toBe("answer failed");
    expect(component.answering).toBeFalse();
  });

  it("requires confirmation before generation and handles success", () => {
    const { agent, component } = setup();
    const confirm = spyOn(window, "confirm");
    component.generateSelected();
    expect(agent.generate).not.toHaveBeenCalled();

    const app = application();
    component.applications = [app];
    component.select(app);
    confirm.and.returnValue(false);
    component.generateSelected();
    expect(agent.generate).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.generateSelected();
    expect(agent.generate).toHaveBeenCalledWith("app-1", {
      selector: configuredModel.selector,
      cvLang: "fr",
      includeLetter: true,
      letterLang: "fr"
    });
    expect(component.status).toContain("compilé");
    expect(component.generating).toBeFalse();
  });

  it("guards busy generation and handles errors", () => {
    const { agent, component } = setup();
    const app = application();
    component.applications = [app];
    component.select(app);
    component.generating = true;
    component.generateSelected();
    expect(agent.generate).not.toHaveBeenCalled();

    component.generating = false;
    spyOn(window, "confirm").and.returnValue(true);
    agent.generate.and.returnValue(throwError(() => new Error("generation failed")));
    component.generateSelected();
    expect(component.error).toBe("generation failed");
    expect(component.generating).toBeFalse();
  });

  it("guards revisions, sends settings and clears the instruction", () => {
    const { agent, component } = setup();
    component.reviseSelected();
    expect(agent.revise).not.toHaveBeenCalled();

    const app = application();
    component.applications = [app];
    component.select(app);
    component.reviseInstruction = "  Insiste sur le signal  ";
    component.reviseSelected();
    expect(agent.revise).toHaveBeenCalledWith("app-1", {
      instruction: "Insiste sur le signal",
      selector: configuredModel.selector,
      cvLang: "fr",
      includeLetter: true,
      letterLang: "fr"
    });
    expect(component.reviseInstruction).toBe("");
    expect(component.status).toContain("recompilée");
  });

  it("handles revision failures and busy guards", () => {
    const { agent, component } = setup();
    const app = application();
    component.applications = [app];
    component.select(app);
    component.reviseInstruction = "Instruction";
    component.revising = true;
    component.reviseSelected();
    expect(agent.revise).not.toHaveBeenCalled();

    component.revising = false;
    agent.revise.and.returnValue(throwError(() => new Error("revision failed")));
    component.reviseSelected();
    expect(component.error).toBe("revision failed");
    expect(component.revising).toBeFalse();
  });

  it("selects applications and saves tracking metadata", () => {
    const { agent, component } = setup();
    const first = application();
    component.error = "old";
    component.status = "old";
    component.select(first);
    expect(component.selectedSelector).toBe(configuredModel.selector);
    expect(component.error).toBe("");
    expect(component.questionAnswers).toEqual({});

    component.applications = [first];
    component.updateSelected();
    expect(agent.update).toHaveBeenCalledWith("app-1", { status: "draft", notes: "" });
    expect(component.status).toBe("Candidature mise à jour.");
  });

  it("guards and reports tracking errors", () => {
    const { agent, component } = setup();
    component.updateSelected();
    expect(agent.update).not.toHaveBeenCalled();
    const app = application();
    component.applications = [app];
    component.select(app);
    component.saving = true;
    component.updateSelected();
    expect(agent.update).not.toHaveBeenCalled();

    component.saving = false;
    agent.update.and.returnValue(throwError(() => new Error("save failed")));
    component.updateSelected();
    expect(component.error).toBe("save failed");
    expect(component.saving).toBeFalse();
  });

  it("downloads both document kinds and handles errors", () => {
    const { agent, component } = setup();
    const app = application();
    const privateComponent = component as unknown as PrivateComponent;
    const downloadBlob = spyOn(privateComponent, "downloadBlob");

    component.downloading = "cv";
    component.download(app, "cv");
    expect(agent.downloadCv).not.toHaveBeenCalled();

    component.downloading = "";
    component.download(app, "cv");
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-CV.pdf");
    component.download(app, "letter");
    expect(downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-sas-ingenieur-logiciel-lettre.pdf");

    agent.downloadCv.and.returnValue(throwError(() => new Error("download failed")));
    component.download(app, "cv");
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
    expect(anchor.download).toBe("file.pdf");
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:test");
  });

  it("prepares, cancels and applies public profile updates", () => {
    const { agent, component } = setup();
    component.proposePublicProfile();
    expect(agent.proposePublicProfile).not.toHaveBeenCalled();

    const proposal = { ...emptySession, pendingPublicProfile: { identity: {} }, pendingPublicProfileSummary: "Résumé" };
    agent.proposePublicProfile.and.returnValue(of(proposal));
    component.publicInstruction = "  Actualise  ";
    component.selectedSelector = configuredModel.selector;
    component.proposePublicProfile();
    expect(agent.proposePublicProfile).toHaveBeenCalledWith("Actualise", configuredModel.selector);
    expect(component.session).toEqual(proposal);

    const confirm = spyOn(window, "confirm");
    confirm.and.returnValue(false);
    component.applyPublicProfile();
    expect(agent.applyPublicProfile).not.toHaveBeenCalled();
    confirm.and.returnValue(true);
    component.applyPublicProfile();
    expect(component.session.pendingPublicProfile).toBeNull();
    expect(component.publicInstruction).toBe("");
  });

  it("uses chat context for a public proposal and handles public errors", () => {
    const { agent, component } = setup();
    component.session = { ...emptySession, messages: [{ role: "user", content: "Nouveau poste", createdAt: "2026" }] };
    component.proposePublicProfile();
    expect(agent.proposePublicProfile).toHaveBeenCalledWith("", undefined);

    agent.proposePublicProfile.and.returnValue(throwError(() => new Error("proposal failed")));
    component.proposePublicProfile();
    expect(component.error).toBe("proposal failed");

    component.session = { ...emptySession, pendingPublicProfile: { identity: {} } };
    spyOn(window, "confirm").and.returnValue(true);
    agent.applyPublicProfile.and.returnValue(throwError(() => new Error("apply failed")));
    component.applyPublicProfile();
    expect(component.error).toBe("apply failed");
    expect(component.publicBusy).toBeFalse();
  });

  it("guards public busy states", () => {
    const { agent, component } = setup();
    component.publicBusy = true;
    component.publicInstruction = "Actualise";
    component.proposePublicProfile();
    expect(agent.proposePublicProfile).not.toHaveBeenCalled();
    component.session = { ...emptySession, pendingPublicProfile: {} };
    component.applyPublicProfile();
    expect(agent.applyPublicProfile).not.toHaveBeenCalled();
  });

  it("cancels, removes and reports deletion failures", () => {
    const { agent, component } = setup();
    const first = application("app-1");
    const second = application("app-2");
    component.applications = [first, second];
    component.selectedId = first.id;
    const confirm = spyOn(window, "confirm");
    confirm.and.returnValue(false);
    component.remove(first);
    expect(agent.remove).not.toHaveBeenCalled();

    confirm.and.returnValue(true);
    component.remove(first);
    expect(component.applications).toEqual([second]);
    expect(component.selectedId).toBe(second.id);

    agent.remove.and.returnValue(throwError(() => new Error("delete failed")));
    component.remove(second);
    expect(component.error).toBe("delete failed");
  });

  it("covers tracking, upsert, defaults, slugs and fallback errors", () => {
    const { component } = setup();
    const first = application("app-1");
    const updated = application("app-1", { role: "Updated" });
    component.applications = [first, application("app-2")];
    (component as unknown as PrivateComponent).upsert(updated);
    expect(component.applications.map((item) => item.role)).toEqual(["Updated", "Ingénieur logiciel"]);
    expect(component.trackByApplicationId(0, updated)).toBe("app-1");
    expect(component.trackByMessage(5)).toBe(5);

    const privateComponent = component as unknown as PrivateComponent;
    expect(privateComponent.emptySession()).toEqual(emptySession);
    expect(privateComponent.emptyForm()).toEqual(jasmine.objectContaining({ cvLang: "fr", includeLetter: true, variant: "auto" }));
    expect(privateComponent.slug(" Éxample SAS ")).toBe("example-sas");
    expect(privateComponent.slug("---")).toBe("document");
    expect(privateComponent.errorMessage(new Error("specific"), "loadError")).toBe("specific");
    expect(privateComponent.errorMessage({}, "loadError")).toBe("Impossible de charger l’agent CV.");
    component.error = "x";
    component.status = "y";
    privateComponent.clearFeedback();
    expect(component.error).toBe("");
    expect(component.status).toBe("");
  });
});
