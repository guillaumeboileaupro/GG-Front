/// <reference types="jasmine" />
import { of } from "rxjs";
import { SecuritySectionComponent } from "./security-section.component";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("SecuritySectionComponent", () => {
  let profile: jasmine.SpyObj<UserProfileService>;
  let i18n: jasmine.SpyObj<I18nService>;

  beforeEach(() => {
    jasmine.clock().install();
    profile = jasmine.createSpyObj<UserProfileService>("UserProfileService", [
      "listSessions",
      "changePassword",
      "logoutAllSessions"
    ]);
    profile.listSessions.and.returnValue(
      of([{ id: "s1", device: "Chrome", lastSeen: "today" }]) as unknown as ReturnType<UserProfileService["listSessions"]>
    );
    profile.changePassword.and.returnValue(
      of({ ok: true }) as unknown as ReturnType<UserProfileService["changePassword"]>
    );
    profile.logoutAllSessions.and.returnValue(
      of({ ok: true }) as unknown as ReturnType<UserProfileService["logoutAllSessions"]>
    );
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("loads sessions and validates password fields before sending", () => {
    const component = new SecuritySectionComponent(profile, i18n);
    expect(component.sessions.length).toBe(1);

    component.updatePassword();
    expect(component.status).toBe("settings.security.error.fields");

    component.currentPassword = "old";
    component.newPassword = "new";
    component.confirmPassword = "other";
    component.updatePassword();
    expect(component.status).toBe("settings.security.error.mismatch");
  });

  it("submits password changes and logout-all actions", () => {
    const component = new SecuritySectionComponent(profile, i18n);
    component.currentPassword = "old";
    component.newPassword = "new";
    component.confirmPassword = "new";

    component.updatePassword();
    expect(profile.changePassword).toHaveBeenCalledWith({ currentPassword: "old", newPassword: "new" });
    expect(component.status).toBe("settings.security.status.sent");
    expect(component.currentPassword).toBe("");

    component.logoutAll();
    expect(profile.logoutAllSessions).toHaveBeenCalled();
    expect(component.status).toBe("settings.security.status.sessions");
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");
  });
});
