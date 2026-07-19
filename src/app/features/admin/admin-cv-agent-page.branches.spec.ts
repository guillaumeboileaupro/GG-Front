import { of, throwError } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import {
  CvAgentKnowledgeDto,
  CvAgentService,
  CvAgentSessionDto,
  CvApplicationDto
} from "./cv-agent.service";

const emptySession: CvAgentSessionDto = {
  messages: [],
  pendingPublicProfileSummary: "",
  pendingPublicProfile: null
};

const knowledge: CvAgentKnowledgeDto = {
  ownerOnly: true,
  ownerEmail: "guillaume@example.test",
  sourceRoot: "/cv-agent-source",
  sourceAvailable: true,
  schemaVersion: 2,
  sourceDigest: "digest",
  competencies: 12,
  experiences: 4,
  education: 3,
  projects: 5,
  researchOutputs: 6,
  memoryFacts: 20,
  historicalCvs: 30,
  sourceDocuments: 8,
  initializedAt: "2026",
  updatedAt: "2026"
};

function application(): CvApplicationDto {
  return {
    id: "app-1",
    agentRunId: "run-1",
    company: "Example",
    role: "Engineer",
    offerUrl: "",
    offerText: "Offre complète",
    cvLang: "fr",
    letterLang: "fr",
    includeLetter: true,
    selector: "gemini:model",
    variant: "auto",
    status: "draft",
    engine: "cv-repository",
    model: "gemini:model",
    analysis: { keywords: [], requiredSkills: [], strengths: [], gaps: [], recommendations: [] },
    targetedCv: { title: "Engineer", summary: "Résumé", skills: [], experiences: [] },
    questions: [{ source: "llm", question: "Question", rationale: "Utile" }],
    coverLetter: "",
    templateName: "AltaCV",
    cvDownloadReady: true,
    letterDownloadReady: true,
    sourceDownloadReady: true,
    editorialReferences: [],
    density: {},
    knowledgeDigest: "",
    notes: "",
    createdAt: "2026",
    updatedAt: "2026"
  };
}

function setup() {
  const agent = jasmine.createSpyObj<CvAgentService>("CvAgentService", [
    "models",
    "knowledge",
    "reimportKnowledge",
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
    "downloadCvSource",
    "downloadLetterSource",
    "update",
    "remove"
  ]);
  const i18n = jasmine.createSpyObj<I18nService>("I18nService", ["getLocale", "t"]);
  i18n.getLocale.and.returnValue("fr");
  i18n.t.and.callFake((key: string) => key);
  const app = application();
  agent.knowledge.and.returnValue(of(knowledge));
  agent.reimportKnowledge.and.returnValue(of({ ...knowledge, historicalCvs: 31 }));
  agent.answer.and.returnValue(of(app));
  agent.generate.and.returnValue(of(app));
  agent.revise.and.returnValue(of(app));
  agent.downloadCv.and.returnValue(of(new Blob(["cv"])));
  agent.downloadLetter.and.returnValue(of(new Blob(["letter"])));
  agent.downloadCvSource.and.returnValue(of(new Blob(["cv-source"])));
  agent.downloadLetterSource.and.returnValue(of(new Blob(["letter-source"])));
  agent.proposePublicProfile.and.returnValue(
    of({
      messages: [{ role: "assistant", content: "Historique distant", createdAt: "2026" }],
      pendingPublicProfileSummary: "Résumé",
      pendingPublicProfile: { identity: {} }
    })
  );
  agent.remove.and.returnValue(of({ ok: true }));
  return { agent, app, component: new AdminCvAgentPageComponent(agent, i18n) };
}

describe("AdminCvAgentPageComponent remaining branches", () => {
  it("loads and reimports the owner knowledge", () => {
    const { agent, component } = setup();

    component.loadKnowledge();
    expect(agent.knowledge).toHaveBeenCalled();
    expect(component.knowledge).toEqual(knowledge);
    expect(component.knowledgeBusy).toBeFalse();

    component.reimportKnowledge();
    expect(agent.reimportKnowledge).toHaveBeenCalled();
    expect(component.knowledge.historicalCvs).toBe(31);
    expect(component.status).toContain("réimportée");
  });

  it("handles knowledge failures and busy guards", () => {
    const { agent, component } = setup();
    agent.knowledge.and.returnValue(throwError(() => new Error("knowledge failed")));
    component.loadKnowledge();
    expect(component.error).toBe("knowledge failed");
    expect(component.knowledgeBusy).toBeFalse();

    agent.reimportKnowledge.and.returnValue(throwError(() => new Error("reimport failed")));
    component.reimportKnowledge();
    expect(component.error).toBe("reimport failed");
    component.knowledgeBusy = true;
    component.reimportKnowledge();
    expect(agent.reimportKnowledge).toHaveBeenCalledTimes(1);
  });

  it("reports each agent activity and blocks analysis when a mounted source is missing", () => {
    const { component } = setup();
    expect(component.activityText).toContain("Prêt");
    component.chatBusy = true;
    expect(component.activityText).toContain("consulte");
    component.chatBusy = false;
    component.revising = true;
    expect(component.activityText).toContain("Révision");
    component.revising = false;
    component.generating = true;
    expect(component.activityText).toContain("Rédaction");
    component.generating = false;
    component.answering = true;
    expect(component.activityText).toContain("Mémorisation");
    component.answering = false;
    component.analyzing = true;
    expect(component.activityText).toContain("Analyse");
    component.analyzing = false;
    component.knowledgeBusy = true;
    expect(component.activityText).toContain("Import");

    component.knowledgeBusy = false;
    component.knowledge = { ...knowledge, sourceAvailable: false };
    component.models = [{
      selector: "gemini:model", provider: "gemini", model: "model", label: "Gemini", key_env: "KEY",
      configured: true, free: true, recommended: true, experimental: false, note: ""
    }];
    component.selectedSelector = "gemini:model";
    component.form.company = "Example";
    component.form.role = "Engineer";
    component.form.offerText = "x".repeat(50);
    expect(component.canAnalyze).toBeFalse();
  });

  it("downloads PDF and TeX kinds lazily", () => {
    const { agent, app, component } = setup();
    const internal = component as unknown as { downloadBlob(blob: Blob, filename: string): void };
    spyOn(internal, "downloadBlob");

    component.download(app, "cv");
    expect(agent.downloadCv).toHaveBeenCalledWith(app.id);
    expect(agent.downloadCvSource).not.toHaveBeenCalled();

    component.download(app, "cv-source");
    expect(agent.downloadCvSource).toHaveBeenCalledWith(app.id);
    expect(internal.downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-engineer-CV.tex");

    component.download(app, "letter-source");
    expect(agent.downloadLetterSource).toHaveBeenCalledWith(app.id);
    expect(internal.downloadBlob).toHaveBeenCalledWith(jasmine.any(Blob), "example-engineer-lettre.tex");
  });

  it("handles source download failures", () => {
    const { agent, app, component } = setup();
    agent.downloadCvSource.and.returnValue(throwError(() => new Error("source failed")));
    component.download(app, "cv-source");
    expect(component.error).toBe("source failed");
    expect(component.downloading).toBe("");
  });

  it("falls back to the application selector for answers, generation and revision", () => {
    const { agent, app, component } = setup();
    component.applications = [app];
    component.selectedId = app.id;
    component.selectedSelector = "";

    component.questionAnswers["llm:Question"] = "Réponse";
    component.answerSelected();
    expect(agent.answer).toHaveBeenCalledWith(app.id, jasmine.any(Array), app.selector);

    spyOn(window, "confirm").and.returnValue(true);
    component.selectedSelector = "";
    component.generateSelected();
    expect(agent.generate).toHaveBeenCalledWith(app.id, jasmine.objectContaining({ selector: app.selector }));

    component.selectedSelector = "";
    component.reviseInstruction = "Révise";
    component.reviseSelected();
    expect(agent.revise).toHaveBeenCalledWith(app.id, jasmine.objectContaining({ selector: app.selector }));
  });

  it("uses a non-empty chat history returned with a public proposal", () => {
    const { agent, component } = setup();
    component.session = {
      ...emptySession,
      messages: [{ role: "user", content: "Historique local", createdAt: "2026" }]
    };

    component.proposePublicProfile();

    expect(agent.proposePublicProfile).toHaveBeenCalled();
    expect(component.session.messages).toEqual([
      { role: "assistant", content: "Historique distant", createdAt: "2026" }
    ]);
  });

  it("clears the selection after deleting the last tracked application", () => {
    const { agent, app, component } = setup();
    component.applications = [app];
    component.selectedId = app.id;
    spyOn(window, "confirm").and.returnValue(true);

    component.remove(app);

    expect(agent.remove).toHaveBeenCalledWith(app.id);
    expect(component.applications).toEqual([]);
    expect(component.selectedId).toBe("");
  });
});
