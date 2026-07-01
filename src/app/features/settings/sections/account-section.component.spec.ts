/// <reference types="jasmine" />
import { of } from "rxjs";
import { AccountSectionComponent } from "./account-section.component";
import { AuthService } from "../../../core/auth/auth.service";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("AccountSectionComponent", () => {
  let auth: jasmine.SpyObj<AuthService>;
  let profile: jasmine.SpyObj<UserProfileService>;
  let i18n: jasmine.SpyObj<I18nService>;

  const createComponent = () => new AccountSectionComponent(auth, profile, i18n);

  beforeEach(() => {
    jasmine.clock().install();
    auth = jasmine.createSpyObj<AuthService>("AuthService", ["logout", "user"]);
    profile = jasmine.createSpyObj<UserProfileService>("UserProfileService", ["requestAccountDeletion"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("derives role and admin flags from the auth snapshot", () => {
    auth.user.and.returnValue({ id: "u1", email: "a@test", role: "ADMIN", roles: ["member"] } as never);

    const component = createComponent();

    expect(component.email).toBe("a@test");
    expect(component.userId).toBe("u1");
    expect(component.isAdmin).toBeTrue();
    expect(component.roleLabel).toBe("roles.admin");
  });

  it("uses safe fallbacks for missing and non-admin snapshots", () => {
    auth.user.and.returnValue(null as never);
    const writeTextSpy = jasmine.createSpy("writeText").and.returnValue(Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextSpy }
    });

    const component = createComponent();
    expect(component.email).toBe("");
    expect(component.userId).toBe("");
    expect(component.createdAt).toBe("");
    expect(component.roleLabel).toBe("-");
    expect(component.isAdmin).toBeFalse();

    component.copyId();
    expect(writeTextSpy).not.toHaveBeenCalled();
    expect(component.message).toBe("");

    auth.user.and.returnValue({ id: "u2", createdAt: "2026-01-01", role: "user", roles: [] } as never);
    expect(component.createdAt).toBe("2026-01-01");
    expect(component.roleLabel).toBe("roles.user");
    expect(component.isAdmin).toBeFalse();

    auth.user.and.returnValue({ id: "u3", role: "guest" } as never);
    expect(component.roleLabel).toBe("roles.user");
  });

  it("handles missing role and roles fields independently", () => {
    auth.user.and.returnValue({ id: "u-admin", roles: ["ADMIN"] } as never);
    const component = createComponent();

    expect(component.roleLabel).toBe("roles.admin");
    expect(component.isAdmin).toBeTrue();

    auth.user.and.returnValue({ id: "u-empty" } as never);
    expect(component.roleLabel).toBe("roles.user");
    expect(component.isAdmin).toBeFalse();
  });

  it("logs out, copies the id, and manages delete confirmation state", () => {
    auth.user.and.returnValue({ id: "u1", role: "user" } as never);
    profile.requestAccountDeletion.and.returnValue(
      of({ ok: true }) as unknown as ReturnType<UserProfileService["requestAccountDeletion"]>
    );
    const writeTextSpy = jasmine.createSpy("writeText").and.returnValue(Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextSpy }
    });

    const component = createComponent();
    component.logout();
    expect(auth.logout).toHaveBeenCalled();
    expect(component.message).toBe("settings.account.message.loggedOut");

    component.copyId();
    expect(writeTextSpy).toHaveBeenCalledWith("u1");
    expect(component.message).toBe("settings.account.message.idCopied");
    jasmine.clock().tick(2000);
    expect(component.message).toBe("");

    component.openDelete();
    expect(component.deleteOpen).toBeTrue();
    component.closeDelete();
    expect(component.deleteOpen).toBeFalse();
    component.openDelete();
    component.confirmDelete();
    expect(profile.requestAccountDeletion).toHaveBeenCalled();
    expect(component.deleteOpen).toBeFalse();
    expect(component.message).toBe("settings.account.message.deleteRequested");
  });
});
