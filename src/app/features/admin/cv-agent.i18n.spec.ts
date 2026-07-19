import { Locale } from "../../core/utils/i18n.service";
import { cvAgentText } from "./cv-agent.i18n";

describe("cvAgentText", () => {
  it("returns French and English translations", () => {
    expect(cvAgentText("fr", "downloadCv")).toBe("Télécharger le CV PDF");
    expect(cvAgentText("en", "downloadCv")).toBe("Download CV PDF");
  });

  it("falls back to French for an unsupported locale", () => {
    expect(cvAgentText("de" as Locale, "title")).toBe("Agent CV privé");
  });

  it("replaces every provided parameter", () => {
    expect(cvAgentText("fr", "deleteConfirm", { role: "Ingénieur", company: "Example" })).toBe(
      "Supprimer la candidature Ingénieur — Example ?"
    );
  });

  it("removes a missing parameter value and supports calls without parameters", () => {
    expect(cvAgentText("en", "deleteConfirm", { role: "Engineer" })).toBe("Delete the application Engineer — ?");
    expect(cvAgentText("fr", "send")).toBe("Envoyer");
  });
});
