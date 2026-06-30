/// <reference types="jasmine" />
import { PrivacySectionComponent } from "./privacy-section.component";
import { SettingsService } from "../services/settings.service";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("PrivacySectionComponent", () => {
  let settings: jasmine.SpyObj<SettingsService> & { snapshot: SettingsService["snapshot"] };
  let profile: jasmine.SpyObj<UserProfileService>;
  let i18n: jasmine.SpyObj<I18nService>;

  beforeEach(() => {
    jasmine.clock().install();
    settings = jasmine.createSpyObj<SettingsService>("SettingsService", ["update"]) as never;
    settings.snapshot = {
      theme: "dark",
      reducedMotion: false,
      denseMode: false,
      notifications: { email: true, system: true, calendar: true, shares: true },
      privacy: { isPrivate: false, allowLinkShare: true, allowIndexing: true },
      advanced: { language: "fr", timezone: "local", dateFormat: "dd/mm/yyyy" }
    };
    profile = jasmine.createSpyObj<UserProfileService>("UserProfileService", ["exportProfile"]);
    profile.exportProfile.and.returnValue(new Blob(["{}"], { type: "application/json" }));
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("persists privacy toggles and exposes transient status helpers", () => {
    const component = new PrivacySectionComponent(settings, profile, i18n);
    component.state.isPrivate = true;
    component.save();

    expect(settings.update).toHaveBeenCalledWith({
      privacy: { isPrivate: true, allowLinkShare: true, allowIndexing: true }
    });
    expect(component.status).toBe("settings.status.updated");
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");

    component.manageSessions();
    expect(component.status).toBe("settings.privacy.sessionsSoon");
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");
  });

  it("exports profile data through a downloadable blob", () => {
    jasmine.clock().mockDate(new Date(2026, 0, 2, 3, 4, 5));
    const component = new PrivacySectionComponent(settings, profile, i18n);
    const objectUrlSpy = spyOn(URL, "createObjectURL").and.returnValue("blob:test");
    const revokeSpy = spyOn(URL, "revokeObjectURL");
    const click = jasmine.createSpy("click");
    const link = { href: "", download: "", click };
    const createElementSpy = spyOn(document, "createElement").and.returnValue(link as never);

    component.downloadData();

    expect(profile.exportProfile).toHaveBeenCalled();
    expect(objectUrlSpy).toHaveBeenCalled();
    expect(createElementSpy).toHaveBeenCalledWith("a");
    expect(link.href).toBe("blob:test");
    expect(link.download).toBe("mes-donnees-2026-01-02_03-04-05.json");
    expect(click).toHaveBeenCalled();
    expect(revokeSpy).toHaveBeenCalledWith("blob:test");
    expect(component.status).toBe("settings.privacy.exported");
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");
  });
});
