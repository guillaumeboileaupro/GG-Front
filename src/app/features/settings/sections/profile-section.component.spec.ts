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

    profileState$.next({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "",
      bio: "",
      avatarUrl: ""
    });
    expect(component.initials).toBe("?");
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
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");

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

  it("ignores avatar changes without a selected file", async () => {
    const component = createComponent();

    await component.onAvatarChange({ target: { files: [], value: "x" } } as never);

    expect(profile.updateProfile).not.toHaveBeenCalled();
    expect(component.error).toBe("");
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
    jasmine.clock().tick(2000);
    expect(component.status).toBe("");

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

    prepareSpy.and.rejectWith("not-an-error");
    await component.onAvatarChange({ target: { files: [file], value: "x" } } as never);
    expect(component.error).toBe("settings.profile.avatarFailed");
  });

  it("chooses the best avatar data url or rejects oversized avatars", async () => {
    const component = createComponent();
    const privateComponent = component as unknown as {
      maxAvatarDataUrlLength: number;
      readFileAsDataUrl: (file: File) => Promise<string>;
      compressDataUrl: (dataUrl: string) => Promise<string>;
      prepareAvatarDataUrl: (file: File) => Promise<string>;
    };
    const file = new File(["x"], "photo.png", { type: "image/png" });
    privateComponent.maxAvatarDataUrlLength = 8;
    const readSpy = spyOn(privateComponent, "readFileAsDataUrl");
    const compressSpy = spyOn(privateComponent, "compressDataUrl");

    readSpy.and.resolveTo("original-too-large");
    compressSpy.and.resolveTo("small");
    await expectAsync(privateComponent.prepareAvatarDataUrl(file)).toBeResolvedTo("small");

    readSpy.and.resolveTo("original");
    compressSpy.and.resolveTo("compressed-too-large");
    await expectAsync(privateComponent.prepareAvatarDataUrl(file)).toBeResolvedTo("original");

    readSpy.and.resolveTo("original-too-large");
    compressSpy.and.resolveTo("compressed-too-large");
    await expectAsync(privateComponent.prepareAvatarDataUrl(file)).toBeRejectedWithError(
      "avatar_too_large"
    );
  });

  it("reads files as data urls", async () => {
    const component = createComponent() as unknown as {
      readFileAsDataUrl: (file: File) => Promise<string>;
    };

    const result = await component.readFileAsDataUrl(
      new File(["avatar"], "avatar.txt", { type: "text/plain" })
    );

    expect(result).toContain("data:text/plain");
  });

  it("loads images and reports decode failures", async () => {
    const component = createComponent() as unknown as {
      loadImage: (dataUrl: string) => Promise<HTMLImageElement>;
    };
    const validSvg =
      "data:image/svg+xml," +
      encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>');

    await expectAsync(component.loadImage(validSvg)).toBeResolved();
    await expectAsync(component.loadImage("data:image/png;base64,not-an-image")).toBeRejectedWithError(
      "image_decode_failed"
    );
  });

  it("returns the original avatar data url when canvas has no 2d context", async () => {
    const component = createComponent() as unknown as {
      loadImage: (dataUrl: string) => Promise<HTMLImageElement>;
      compressDataUrl: (dataUrl: string) => Promise<string>;
    };
    spyOn(component, "loadImage").and.resolveTo({ width: 1200, height: 600 } as HTMLImageElement);
    spyOn(document, "createElement").and.returnValue({
      width: 0,
      height: 0,
      getContext: () => null
    } as unknown as HTMLCanvasElement);

    await expectAsync(component.compressDataUrl("data:image/png;base64,original")).toBeResolvedTo(
      "data:image/png;base64,original"
    );
  });

  it("compresses avatar images with the smallest acceptable canvas candidate", async () => {
    const component = createComponent() as unknown as {
      maxAvatarDataUrlLength: number;
      loadImage: (dataUrl: string) => Promise<HTMLImageElement>;
      compressDataUrl: (dataUrl: string) => Promise<string>;
    };
    const drawImage = jasmine.createSpy("drawImage");
    const fillRect = jasmine.createSpy("fillRect");
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        fillStyle: "",
        fillRect,
        drawImage
      }),
      toDataURL: jasmine
        .createSpy("toDataURL")
        .and.returnValues("candidate-long", "candidate-long", "candidate-ok")
    };
    component.maxAvatarDataUrlLength = "candidate-ok".length;
    spyOn(component, "loadImage").and.resolveTo({ width: 1280, height: 640 } as HTMLImageElement);
    spyOn(document, "createElement").and.returnValue(canvas as unknown as HTMLCanvasElement);

    const result = await component.compressDataUrl("data:image/png;base64,original");

    expect(result).toBe("candidate-ok");
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(320);
    expect(fillRect).toHaveBeenCalledWith(0, 0, 640, 320);
    expect(drawImage).toHaveBeenCalled();
  });

  it("compresses avatar images with zero dimensions using safe fallbacks", async () => {
    const component = createComponent() as unknown as {
      maxAvatarDataUrlLength: number;
      loadImage: (dataUrl: string) => Promise<HTMLImageElement>;
      compressDataUrl: (dataUrl: string) => Promise<string>;
    };
    const fillRect = jasmine.createSpy("fillRect");
    const drawImage = jasmine.createSpy("drawImage");
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({
        fillStyle: "",
        fillRect,
        drawImage
      }),
      toDataURL: jasmine.createSpy("toDataURL").and.returnValue("tiny")
    };
    component.maxAvatarDataUrlLength = 100;
    spyOn(component, "loadImage").and.resolveTo({ width: 0, height: 0 } as HTMLImageElement);
    spyOn(document, "createElement").and.returnValue(canvas as unknown as HTMLCanvasElement);

    const result = await component.compressDataUrl("data:image/png;base64,original");

    expect(result).toBe("tiny");
    expect(canvas.width).toBe(1);
    expect(canvas.height).toBe(1);
    expect(fillRect).toHaveBeenCalledWith(0, 0, 1, 1);
  });
});
