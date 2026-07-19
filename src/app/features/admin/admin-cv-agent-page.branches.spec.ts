import { of } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import { CvAgentService, CvAgentSessionDto, CvApplicationDto } from "./cv-agent.service";

const emptySession: CvAgentSessionDto = {
  messages: [],
  pendingPublicProfileSummary: "",
  pendingPublicProfile: null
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
    cvDownloadReady: false,
    letterDownloadReady: false,
    sourceDownloadReady: false,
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
  agent.answer.and.returnValue(of(app));
  agent.generate.and.returnValue(of(app));
  agent.revise.and.returnValue(of(app));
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
