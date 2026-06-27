/// <reference types="jasmine" />
import { SettingsComponent } from "./settings.component";
import { I18nService } from "../../core/utils/i18n.service";

describe("SettingsComponent", () => {
  it("starts on the account section and exposes all expected menu ids", () => {
    const component = new SettingsComponent({} as I18nService);

    expect(component.activeSection).toBe("account");
    expect(component.sections.map((section) => section.id)).toEqual([
      "account",
      "profile",
      "security",
      "appearance",
      "notifications",
      "privacy",
      "google",
      "advanced"
    ]);
  });

  it("changes the active section when select is called", () => {
    const component = new SettingsComponent({} as I18nService);

    component.select("privacy");

    expect(component.activeSection).toBe("privacy");
  });
});
