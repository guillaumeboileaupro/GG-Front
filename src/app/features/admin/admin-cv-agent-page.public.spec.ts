import { of, throwError } from "rxjs";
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
    company: "Example",
    role: "Engineer",
    offerUrl: "",
    offerText: "Offre",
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
    createdAt: "2026",
    updatedAt: "2026"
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

describe("AdminCvAgentPageComponent public CV workflow", () => {
  it("guards proposals without context and while busy", () => {
    const { agent, component } = setup();
    component.proposePublicProfile();
    expect(agent.proposePublicProfile).not.toHaveBeenCalled();

    component.publicInstruction = "Actualise";
    component.publicBusy = true;
    component.proposePublicProfile();
    expect(agent.proposePublicProfile).not.toHaveBeenCalled();
  });

  it("prepares a proposal from a trimmed instruction", () => {
    const { agent, component } = setup();
    const proposed = {
      ...emptySession,
      pendingPublicProfile: { identity: { title: "Nouveau titre" } },
      pendingPublicProfileSummary: "Résumé des changements"
    };
    agent.proposePublicProfile.and.returnValue(of(proposed));
    component.publicInstruction = "  Actualise le titre  ";

    component.proposePublicProfile();

    expect(agent.proposePublicProfile).toHaveBeenCalledWith("Actualise le titre");
    expect(component.session).toEqual(proposed);
    expect(component.publicBusy).toBeFalse();
    expect(component.status).toBe("La proposition de mise à jour du CV public est prête.");
  });

  it("prepares a proposal from chat when no instruction is entered", () => {
    const { agent, component } = setup();
    component.session = {
      ...emptySession,
      messages: [{ role: "user", content: "Nouveau poste", createdAt: "2026" }]
    };

    component.proposePublicProfile();

    expect(agent.proposePublicProfile).toHaveBeenCalledWith("");
  });

  it("reports proposal failures", () => {
    const { agent, component } = setup();
    component.publicInstruction = "Actualise";
    agent.proposePublicProfile.and.returnValue(throwError(() => new Error("proposal failed")));

    component.proposePublicProfile();

    expect(component.error).toBe("proposal failed");
    expect(component.publicBusy).toBeFalse();
  });

  it("guards application without a proposal and while busy", () => {
    const { agent, component } = setup();
    component.applyPublicProfile();
    expect(agent.applyPublicProfile).not.toHaveBeenCalled();

    component.session = {
      ...emptySession,
      pendingPublicProfile: { identity: {} },
      pendingPublicProfileSummary: "Résumé"
    };
    component.publicBusy = true;
    component.applyPublicProfile();
    expect(agent.applyPublicProfile).not.toHaveBeenCalled();
  });

  it("cancels public profile application", () => {
    const { agent, component } = setup();
    component.session = {
      ...emptySession,
      pendingPublicProfile: { identity: {} },
      pendingPublicProfileSummary: "Résumé"
    };
    spyOn(window, "confirm").and.returnValue(false);

    component.applyPublicProfile();

    expect(agent.applyPublicProfile).not.toHaveBeenCalled();
  });

  it("applies a confirmed public profile and clears the proposal", () => {
    const { agent, component } = setup();
    component.session = {
      ...emptySession,
      pendingPublicProfile: { identity: {} },
      pendingPublicProfileSummary: "Résumé"
    };
    component.publicInstruction = "Actualise";
    spyOn(window, "confirm").and.returnValue(true);

    component.applyPublicProfile();

    expect(agent.applyPublicProfile).toHaveBeenCalled();
    expect(component.session.pendingPublicProfile).toBeNull();
    expect(component.session.pendingPublicProfileSummary).toBe("");
    expect(component.publicInstruction).toBe("");
    expect(component.publicBusy).toBeFalse();
    expect(component.status).toBe("Le CV public général a été mis à jour sans modification de son apparence.");
  });

  it("reports public profile application failures", () => {
    const { agent, component } = setup();
    component.session = {
      ...emptySession,
      pendingPublicProfile: { identity: {} },
      pendingPublicProfileSummary: "Résumé"
    };
    spyOn(window, "confirm").and.returnValue(true);
    agent.applyPublicProfile.and.returnValue(throwError(() => new Error("apply failed")));

    component.applyPublicProfile();

    expect(component.error).toBe("apply failed");
    expect(component.publicBusy).toBeFalse();
  });
});
