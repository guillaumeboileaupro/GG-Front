/// <reference types="jasmine" />
import { BehaviorSubject, of, throwError } from "rxjs";
import { ProfileSectionComponent } from "./profile-section.component";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("ProfileSectionComponent", () => {
  let profileState$: BehaviorSubject<{
    displayName: string;
    firstName: string;
    lastName: string;
    username: string;
    bio: string;
    avatarUrl: string;
  }>;
  let profile: jasmine.SpyObj<UserProfileService> & { profile$: typeof profileState$ };
  let i18n: jasmine.SpyObj<I18nService>;

  const createComponent = () => new ProfileSectionComponent(profile, i18n);

  beforeEach(() => {
    jasmine.clock().install();
    profileState$ = new BehaviorSubject({
      displayName: "Jane",
      firstName: "Jane",
      lastName: "Doe",
      username: "jdoe",
      bio: "Hello",
      avatarUrl: "/avatar.png"
    });
    profile = jasmine.createSpyObj<UserProfileService>("UserProfileService", [
      "updateProfile"
    ]) as never;
    profile.profile$ = profileState$;
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("hydrates fields from the profile stream and computes initials", () => {
    const component = createComponent();

    expect(component.displayName).toBe("Jane");
    expect(component.username).toBe("jdoe");
    expect(component.initials).toBe("J");

    profileState$.next({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "robot",
      bio: "",
      avatarUrl: ""
    });
    expect(component.initials).toBe("R");
  });

  it("saves profile updates and exposes generic error on failure", () => {
    const component = createComponent();
    profile.updateProfile.and.returnValue(of({}) as never);

    component.displayName = "Jane Doe";
    component.save();
    expect(profile.updateProfile).toHaveBeenCalledWith({
      displayName: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      username: "jdoe",
      bio: "Hello",
      avatarUrl: "/avatar.png"
    });
    expect(component.status).toBe("settings.profile.saved");
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");

    profile.updateProfile.and.returnValue(throwError(() => new Error("boom")) as never);
    component.save();
    expect(component.error).toBe("error.generic");
  });

  it("removes the avatar and handles failure", () => {
    const component = createComponent();
    profile.updateProfile.and.returnValue(of({}) as never);

    component.removeAvatar();
    expect(profile.updateProfile).toHaveBeenCalledWith({ avatarUrl: "" });
    expect(component.avatarUrl).toBe("");
    expect(component.status).toBe("settings.profile.avatarRemoved");

    profile.updateProfile.and.returnValue(throwError(() => new Error("boom")) as never);
    component.removeAvatar();
    expect(component.error).toBe("settings.profile.avatarFailed");
  });

  it("rejects non-image avatar uploads early", async () => {
    const component = createComponent();
    const file = new File(["x"], "note.txt", { type: "text/plain" });

    await component.onAvatarChange({ target: { files: [file], value: "x" } } as never);

    expect(component.error).toBe("settings.profile.avatarInvalid");
  });

  it("saves avatar uploads after preparing the data url and handles service failure", async () => {
    const component = createComponent();
    const file = new File(["x"], "photo.png", { type: "image/png" });
    spyOn(component as unknown as { prepareAvatarDataUrl: (file: File) => Promise<string> }, "prepareAvatarDataUrl").and.resolveTo(
      "data:image/png;base64,ok"
    );
    profile.updateProfile.and.returnValue(of({}) as never);

    await component.onAvatarChange({ target: { files: [file], value: "x" } } as never);
    expect(profile.updateProfile).toHaveBeenCalledWith({ avatarUrl: "data:image/png;base64,ok" });
    expect(component.status).toBe("settings.profile.avatarSaved");
    expect(component.avatarSaving).toBeFalse();

    profile.updateProfile.and.returnValue(throwError(() => new Error("boom")) as never);
    await component.onAvatarChange({ target: { files: [file], value: "x" } } as never);
    expect(component.error).toBe("settings.profile.avatarFailed");
  });

  it("maps avatar preparation failures to the right messages", async () => {
    const component = createComponent();
    const file = new File(["x"], "photo.png", { type: "image/png" });
    const prepareSpy = spyOn(
      component as unknown as { prepareAvatarDataUrl: (file: File) => Promise<string> },
      "prepareAvatarDataUrl"
    );

    prepareSpy.and.rejectWith(new Error("avatar_too_large"));
    await component.onAvatarChange({ target: { files: [file], value: "x" } } as never);
    expect(component.error).toBe("settings.profile.avatarTooLarge");

    prepareSpy.and.rejectWith(new Error("other"));
    await component.onAvatarChange({ target: { files: [file], value: "x" } } as never);
    expect(component.error).toBe("settings.profile.avatarFailed");
  });
});
