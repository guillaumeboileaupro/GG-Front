/// <reference types="jasmine" />
import { of, Subject, throwError } from "rxjs";
import { GoogleSectionComponent } from "./google-section.component";
import { ApiService } from "../../../core/api/api.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("GoogleSectionComponent", () => {
  let api: jasmine.SpyObj<ApiService>;
  let i18n: jasmine.SpyObj<I18nService>;

  const createComponent = () => new GoogleSectionComponent(api, i18n);

  beforeEach(() => {
    jasmine.clock().install();
    localStorage.clear();
    api = jasmine.createSpyObj<ApiService>("ApiService", [
      "startGoogleOAuth",
      "getGoogleAuthStatus",
      "disconnectGoogleAuth"
    ]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    localStorage.clear();
  });

  it("loads persisted prefs, subscribes to status on init, and unsubscribes on destroy", () => {
    localStorage.setItem("pc_google_prefs", JSON.stringify({ drive: false }));
    api.getGoogleAuthStatus.and.returnValue(
      of({ connected: true, email: "user@test", scopes: ["drive.readonly"] }) as never
    );
    const addSpy = spyOn(window, "addEventListener");
    const removeSpy = spyOn(window, "removeEventListener");

    const component = createComponent();
    expect(component.googlePrefs.drive).toBeFalse();

    component.ngOnInit();
    expect(addSpy).toHaveBeenCalled();
    expect(component.googleConnected).toBeTrue();
    expect(component.googleEmail).toBe("user@test");
    expect(component.googleScopes).toEqual(["drive.readonly"]);

    component.ngOnDestroy();
    expect(removeSpy).toHaveBeenCalled();
  });

  it("starts OAuth and maps start failure to a generic error", () => {
    api.startGoogleOAuth.and.returnValue(new Subject<{ url: string }>() as never);
    const component = createComponent();

    component.connectGoogle();
    expect(component.googleLoading).toBeTrue();
    expect(api.startGoogleOAuth).toHaveBeenCalled();
    expect(component.error).toBe("");

    api.startGoogleOAuth.and.returnValue(throwError(() => new Error("boom")) as never);
    component.connectGoogle();
    expect(component.googleLoading).toBeFalse();
    expect(component.error).toBe("settings.google.error.generic");
  });

  it("checks status with success and failure callbacks", () => {
    const component = createComponent();
    let callbackValue = false;

    api.getGoogleAuthStatus.and.returnValue(of({ connected: true, email: "user@test" }) as never);
    component.checkGoogleStatus((connected) => {
      callbackValue = connected;
    });
    expect(callbackValue).toBeTrue();
    expect(component.googleScopes).toEqual([]);

    api.getGoogleAuthStatus.and.returnValue(of({ connected: false, email: "", scopes: [] }) as never);
    component.checkGoogleStatus((connected) => {
      callbackValue = connected;
    });
    expect(callbackValue).toBeFalse();
    expect(component.googleLoading).toBeFalse();

    api.getGoogleAuthStatus.and.returnValue(throwError(() => new Error("boom")) as never);
    component.checkGoogleStatus((connected) => {
      callbackValue = connected;
    });
    expect(callbackValue).toBeFalse();
    expect(component.googleConnected).toBeFalse();
    expect(component.googleScopes).toEqual([]);
  });

  it("disconnects and saves preferences with transient feedback", () => {
    const component = createComponent();
    api.disconnectGoogleAuth.and.returnValue(of({ ok: true }) as never);
    spyOn(component, "checkGoogleStatus");

    component.googleConnected = true;
    component.googleEmail = "user@test";
    component.googleScopes = ["drive"];
    component.disconnectGoogle();

    expect(component.googleConnected).toBeFalse();
    expect(component.message).toBe("settings.google.disconnected");
    jasmine.clock().tick(2000);
    expect(component.message).toBe("");

    component.googlePrefs.drive = false;
    component.saveGooglePrefs();
    expect(localStorage.getItem("pc_google_prefs")).toContain("\"drive\":false");
    expect(component.checkGoogleStatus).toHaveBeenCalled();
    expect(component.message).toBe("settings.google.saved");
    jasmine.clock().tick(2000);
    expect(component.message).toBe("");

    api.disconnectGoogleAuth.and.returnValue(throwError(() => new Error("boom")) as never);
    component.googleLoading = true;
    component.disconnectGoogle();
    expect(component.googleLoading).toBeFalse();
  });

  it("reacts to oauth message events and maps error reasons", () => {
    const component = createComponent();
    spyOn(component, "checkGoogleStatus");
    const listener = (component as unknown as { oauthListener: (event: MessageEvent) => void }).oauthListener;

    listener(new MessageEvent("message", { data: { type: "other", status: "error" } }));
    expect(component.checkGoogleStatus).not.toHaveBeenCalled();

    listener(new MessageEvent("message", { data: { type: "google-oauth", status: "ok" } }));
    expect(component.error).toBe("");
    expect(component.checkGoogleStatus).toHaveBeenCalled();

    listener(
      new MessageEvent("message", {
        data: { type: "google-oauth", status: "error", reason: "access_denied", description: "access_denied" }
      })
    );
    expect(component.error).toBe("settings.google.error.accessDenied");

    listener(
      new MessageEvent("message", {
        data: { type: "google-oauth", status: "error", reason: "invalid_client", description: "" }
      })
    );
    expect(component.error).toBe("settings.google.error.client");

    listener(
      new MessageEvent("message", {
        data: { type: "google-oauth", status: "error", reason: "", description: "app not verified" }
      })
    );
    expect(component.error).toBe("settings.google.error.notVerified");
  });
});
