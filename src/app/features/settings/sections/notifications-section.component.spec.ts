/// <reference types="jasmine" />
import { NotificationsSectionComponent } from "./notifications-section.component";
import { SettingsService } from "../services/settings.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("NotificationsSectionComponent", () => {
  it("saves a notifications snapshot through settings", () => {
    jasmine.clock().install();
    try {
      const settings = jasmine.createSpyObj<SettingsService>("SettingsService", ["update"]) as jasmine.SpyObj<SettingsService> & {
        snapshot: SettingsService["snapshot"];
      };
      settings.snapshot = {
        theme: "dark",
        reducedMotion: false,
        denseMode: false,
        notifications: { email: true, system: false, calendar: true, shares: false },
        privacy: { isPrivate: true, allowLinkShare: true, allowIndexing: false },
        advanced: { language: "fr", timezone: "local", dateFormat: "dd/mm/yyyy" }
      };
      const i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
      i18n.t.and.returnValue("updated");

      const component = new NotificationsSectionComponent(settings, i18n);
      component.state.email = false;
      component.save();

      expect(settings.update).toHaveBeenCalledWith({
        notifications: { email: false, system: false, calendar: true, shares: false }
      });
      expect(component.status).toBe("updated");
      jasmine.clock().tick(2000);
      expect(component.status).toBe("");
    } finally {
      jasmine.clock().uninstall();
    }
  });
});
