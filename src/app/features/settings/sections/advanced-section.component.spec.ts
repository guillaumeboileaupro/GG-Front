/// <reference types="jasmine" />
import { of, throwError } from "rxjs";
import { AdvancedSectionComponent } from "./advanced-section.component";
import { SettingsService } from "../services/settings.service";
import { I18nService } from "../../../core/utils/i18n.service";
import { HttpClient } from "@angular/common/http";

describe("AdvancedSectionComponent", () => {
  let settings: jasmine.SpyObj<SettingsService> & { snapshot: SettingsService["snapshot"] };
  let http: jasmine.SpyObj<HttpClient>;
  let i18n: jasmine.SpyObj<I18nService>;

  const createComponent = () => new AdvancedSectionComponent(settings, http, i18n);

  beforeEach(() => {
    jasmine.clock().install();
    settings = jasmine.createSpyObj<SettingsService>(
      "SettingsService",
      ["setLanguage", "setTimezone", "setDateFormat", "resetUi", "resetApp"]
    ) as never;
    settings.snapshot = {
      theme: "dark",
      reducedMotion: false,
      denseMode: false,
      notifications: { email: true, system: true, calendar: true, shares: true },
      privacy: { isPrivate: true, allowLinkShare: true, allowIndexing: false },
      advanced: { language: "fr", timezone: "local", dateFormat: "dd/mm/yyyy" }
    };
    http = jasmine.createSpyObj<HttpClient>("HttpClient", ["get"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("tracks dirty preferences and saves all modified fields", () => {
    const component = createComponent();
    component.language = "en";
    component.timezone = "UTC";
    component.dateFormat = "yyyy-mm-dd";

    expect(component.preferencesDirty).toBeTrue();

    component.saveAllPreferences();

    expect(settings.setLanguage).toHaveBeenCalledWith("en");
    expect(settings.setTimezone).toHaveBeenCalledWith("UTC");
    expect(settings.setDateFormat).toHaveBeenCalledWith("yyyy-mm-dd");
    expect(component.preferencesSaving).toBeTrue();
    expect(component.status).toBe("settings.status.updated");
    jasmine.clock().tick(650);
    expect(component.preferencesSaving).toBeFalse();
    jasmine.clock().tick(1350);
    expect(component.status).toBe("");
  });

  it("reports when no preference changed and saves one-by-one setters", () => {
    const component = createComponent();

    component.saveAllPreferences();
    expect(component.status).toBe("settings.advanced.status.noChanges");

    component.language = "en";
    component.saveLanguage();
    component.timezone = "UTC";
    component.saveTimezone();
    component.dateFormat = "mm/dd/yyyy";
    component.saveDateFormat();

    expect(settings.setLanguage).toHaveBeenCalledWith("en");
    expect(settings.setTimezone).toHaveBeenCalledWith("UTC");
    expect(settings.setDateFormat).toHaveBeenCalledWith("mm/dd/yyyy");
  });

  it("resets ui and app state, navigation, report toggling, and doctor command copy", () => {
    const component = createComponent();
    settings.resetUi.and.callFake(() => {
      settings.snapshot = {
        ...settings.snapshot,
        advanced: { language: "en", timezone: "UTC", dateFormat: "yyyy-mm-dd" }
      };
    });
    const scrollIntoView = jasmine.createSpy("scrollIntoView");
    spyOn(document, "getElementById").and.returnValue({ scrollIntoView } as never);
    const writeTextSpy = jasmine.createSpy("writeText").and.returnValue(Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextSpy }
    });

    component.selectNav("storage");
    expect(component.activeNavId).toBe("storage");
    expect(component.mobileNavId).toBe("storage");
    expect(scrollIntoView).toHaveBeenCalled();

    component.onMobileNavChange("developer");
    expect(component.activeNavId).toBe("developer");

    component.resetUi();
    expect(settings.resetUi).toHaveBeenCalled();
    expect(component.language).toBe("en");
    expect(component.timezone).toBe("UTC");
    expect(component.dateFormat).toBe("yyyy-mm-dd");

    component.openReset();
    expect(component.resetOpen).toBeTrue();
    component.confirmReset();
    expect(settings.resetApp).toHaveBeenCalled();
    expect(component.resetOpen).toBeFalse();

    component.copyDoctor();
    expect(writeTextSpy).toHaveBeenCalledWith("make doctor");

    component.reportRaw = "line";
    component.toggleReport();
    expect(component.reportOpen).toBeTrue();
    component.toggleReport();
    expect(component.reportOpen).toBeFalse();
  });

  it("parses doctor reports into titled sections", () => {
    const component = createComponent();
    component.reportRaw = [
      "== Health ==",
      "ok",
      "",
      "Actions recommandées:",
      "- restart",
      "== Storage ==",
      "full"
    ].join("\n");

    component.parseReport();

    expect(component.reportSections).toEqual([
      { title: "Health", body: "ok" },
      { title: "settings.advanced.actionsRecommended", body: "- restart" },
      { title: "Storage", body: "full" }
    ]);
  });

  it("runs doctor and handles success plus failure variants", () => {
    const component = createComponent();
    http.get.and.returnValue(
      of({ ok: true, exitCode: 0, durationMs: 25, output: "== Health ==\nok" }) as never
    );

    component.runDoctor();

    expect(component.doctorLoading).toBeFalse();
    expect(component.doctorMeta).toEqual({ ok: true, exitCode: 0, durationMs: 25 });
    expect(component.reportOpen).toBeTrue();
    expect(component.reportSections[0].title).toBe("Health");

    http.get.and.returnValue(throwError(() => ({ status: 403 })) as never);
    component.runDoctor();
    expect(component.doctorError).toBe("settings.advanced.error.adminRequired");

    http.get.and.returnValue(throwError(() => ({ status: 0 })) as never);
    component.runDoctor();
    expect(component.doctorError).toBe("settings.advanced.error.diagnosticOffline");

    http.get.and.returnValue(throwError(() => ({ status: 500, error: { output: "== Raw ==\nko" } })) as never);
    component.runDoctor();
    expect(component.doctorError).toBe("settings.advanced.error.diagnosticFailed");
    expect(component.reportSections[0].title).toBe("Raw");
  });

  it("checks api health and exposes failure state", () => {
    const component = createComponent();
    http.get.and.returnValue(of({ status: "ok", timestamp: "2026-06-28T10:00:00Z" }) as never);

    component.checkApi();
    expect(component.health).toEqual({ status: "ok", timestamp: "2026-06-28T10:00:00Z" });
    expect(component.healthLoading).toBeFalse();

    http.get.and.returnValue(throwError(() => new Error("boom")) as never);
    component.checkApi();
    expect(component.healthError).toBe("settings.advanced.error.apiUnavailable");
  });
});
