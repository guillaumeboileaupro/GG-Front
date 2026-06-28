/// <reference types="jasmine" />
import { AppearanceSectionComponent } from "./appearance-section.component";
import { SettingsService } from "../services/settings.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("AppearanceSectionComponent", () => {
  let settings: jasmine.SpyObj<SettingsService> & { snapshot: SettingsService["snapshot"] };
  let i18n: jasmine.SpyObj<I18nService>;

  beforeEach(() => {
    jasmine.clock().install();
    settings = jasmine.createSpyObj<SettingsService>("SettingsService", ["setTheme", "setReducedMotion", "setDenseMode"]) as never;
    settings.snapshot = {
      theme: "dark",
      reducedMotion: true,
      denseMode: false,
      notifications: { email: true, system: true, calendar: true, shares: true },
      privacy: { isPrivate: true, allowLinkShare: true, allowIndexing: false },
      advanced: { language: "fr", timezone: "local", dateFormat: "dd/mm/yyyy" }
    };
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.returnValue("updated");
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("applies theme, motion and density changes through settings", () => {
    const component = new AppearanceSectionComponent(settings, i18n);
    component.theme = "light";
    component.reducedMotion = false;
    component.denseMode = true;

    component.applyTheme();
    component.applyMotion();
    component.applyDensity();

    expect(settings.setTheme).toHaveBeenCalledWith("light");
    expect(settings.setReducedMotion).toHaveBeenCalledWith(false);
    expect(settings.setDenseMode).toHaveBeenCalledWith(true);
    expect(component.status).toBe("updated");
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");
  });
});
