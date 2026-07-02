/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { SettingsService } from "./settings.service";
import { ThemeService } from "../../../core/theme/theme.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("SettingsService", () => {
  let theme: jasmine.SpyObj<ThemeService>;
  let i18n: jasmine.SpyObj<I18nService>;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.documentElement.lang = "";
    delete document.documentElement.dataset["timezone"];
    delete document.documentElement.dataset["dateFormat"];

    theme = jasmine.createSpyObj<ThemeService>("ThemeService", ["getTheme", "setTheme"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["setLocale"]);
    theme.getTheme.and.returnValue("light");

    TestBed.configureTestingModule({
      providers: [
        SettingsService,
        { provide: ThemeService, useValue: theme },
        { provide: I18nService, useValue: i18n }
      ]
    });
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.documentElement.lang = "";
    delete document.documentElement.dataset["timezone"];
    delete document.documentElement.dataset["dateFormat"];
  });

  it("loads persisted settings and applies theme plus advanced preferences", () => {
    localStorage.setItem(
      "pc_settings",
      JSON.stringify({
        reducedMotion: true,
        denseMode: true,
        advanced: {
          language: "en",
          timezone: "UTC",
          dateFormat: "yyyy-mm-dd"
        }
      })
    );

    const service = TestBed.inject(SettingsService);

    expect(service.snapshot.theme).toBe("light");
    expect(service.snapshot.reducedMotion).toBeTrue();
    expect(service.snapshot.denseMode).toBeTrue();
    expect(service.snapshot.advanced.language).toBe("en");
    expect(theme.setTheme).toHaveBeenCalledWith("light");
    expect(i18n.setLocale).toHaveBeenCalledWith("en");
    expect(document.documentElement.classList.contains("pref-reduced-motion")).toBeTrue();
    expect(document.documentElement.classList.contains("pref-dense")).toBeTrue();
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dataset["timezone"]).toBe("UTC");
    expect(document.documentElement.dataset["dateFormat"]).toBe("yyyy-mm-dd");
  });

  it("updates the state, persists it, and reapplies UI preferences", () => {
    const service = TestBed.inject(SettingsService);

    service.setTheme("system");
    service.setReducedMotion(true);
    service.setDenseMode(true);
    service.setLanguage("en");
    service.setTimezone("Europe/Paris");
    service.setDateFormat("mm/dd/yyyy");

    const stored = JSON.parse(localStorage.getItem("pc_settings") || "{}");
    expect(service.snapshot.theme).toBe("system");
    expect(service.snapshot.reducedMotion).toBeTrue();
    expect(service.snapshot.denseMode).toBeTrue();
    expect(service.snapshot.advanced).toEqual({
      language: "en",
      timezone: "Europe/Paris",
      dateFormat: "mm/dd/yyyy"
    });
    expect(stored.advanced).toEqual(service.snapshot.advanced);
    expect(theme.setTheme).toHaveBeenCalledWith("system");
    expect(i18n.setLocale).toHaveBeenCalledWith("en");
    expect(localStorage.getItem("pc_reduced_motion")).toBe("1");
    expect(localStorage.getItem("pc_dense")).toBe("1");
  });

  it("loads defaults when no persisted settings exist and applies disabled UI flags", () => {
    const service = TestBed.inject(SettingsService);

    expect(service.snapshot.theme).toBe("light");
    expect(service.snapshot.reducedMotion).toBeFalse();
    expect(service.snapshot.denseMode).toBeFalse();
    expect(localStorage.getItem("pc_reduced_motion")).toBe("0");
    expect(localStorage.getItem("pc_dense")).toBe("0");
    expect(document.documentElement.classList.contains("pref-reduced-motion")).toBeFalse();
    expect(document.documentElement.classList.contains("pref-dense")).toBeFalse();
    expect(i18n.setLocale).toHaveBeenCalledWith("fr");
  });

  it("resetUi restores defaults while preserving the current theme", () => {
    const service = TestBed.inject(SettingsService);
    service.update({
      theme: "dark",
      reducedMotion: true,
      denseMode: true,
      notifications: { email: false, system: false, calendar: false, shares: false },
      privacy: { isPrivate: false, allowLinkShare: false, allowIndexing: true },
      advanced: { language: "en", timezone: "UTC", dateFormat: "yyyy-mm-dd" }
    });

    service.resetUi();

    expect(service.snapshot.theme).toBe("dark");
    expect(service.snapshot.reducedMotion).toBeFalse();
    expect(service.snapshot.denseMode).toBeFalse();
    expect(service.snapshot.notifications.email).toBeTrue();
    expect(service.snapshot.privacy.isPrivate).toBeTrue();
    expect(service.snapshot.advanced).toEqual({
      language: "fr",
      timezone: "local",
      dateFormat: "dd/mm/yyyy"
    });
    expect(i18n.setLocale).toHaveBeenCalledWith("fr");
  });

  it("exports the current settings as json", async () => {
    const service = TestBed.inject(SettingsService);
    service.setTheme("dark");
    service.setLanguage("en");

    const blob = service.exportSettings();
    const payload = JSON.parse(await blob.text());

    expect(blob.type).toBe("application/json");
    expect(payload.settings.theme).toBe("dark");
    expect(payload.settings.advanced.language).toBe("en");
    expect(typeof payload.exportedAt).toBe("string");
  });

  it("resetApp removes application storage keys and can skip browser reload", () => {
    const service = TestBed.inject(SettingsService);
    localStorage.setItem("pc_settings", "settings");
    localStorage.setItem("pc_reduced_motion", "1");
    localStorage.setItem("gg_session", "session");
    localStorage.setItem("calendar:view", "month");
    localStorage.setItem("theme", "dark");
    localStorage.setItem("driveView", "grid");
    localStorage.setItem("external", "keep");

    service.resetApp({ reload: false });

    expect(localStorage.getItem("pc_settings")).toBeNull();
    expect(localStorage.getItem("pc_reduced_motion")).toBeNull();
    expect(localStorage.getItem("gg_session")).toBeNull();
    expect(localStorage.getItem("calendar:view")).toBeNull();
    expect(localStorage.getItem("theme")).toBeNull();
    expect(localStorage.getItem("driveView")).toBeNull();
    expect(localStorage.getItem("external")).toBe("keep");
  });

  it("resetApp ignores storage enumeration failures when reload is disabled", () => {
    const service = TestBed.inject(SettingsService);
    spyOn(Object, "keys").and.throwError("storage unavailable");

    expect(() => service.resetApp({ reload: false })).not.toThrow();
  });

  it("resetApp reloads the page by default", () => {
    const service = TestBed.inject(SettingsService);
    const reloadPage = spyOn(service as unknown as { reloadPage: () => void }, "reloadPage");

    service.resetApp();

    expect(reloadPage).toHaveBeenCalled();
  });

  it("falls back to theme defaults when persisted settings are invalid", () => {
    localStorage.setItem("pc_settings", "{invalid");

    const service = TestBed.inject(SettingsService);

    expect(service.snapshot.theme).toBe("light");
    expect(service.snapshot.advanced.language).toBe("fr");
    expect(theme.setTheme).toHaveBeenCalledWith("light");
  });

  it("ignores storage and document failures while keeping service state usable", () => {
    spyOn(localStorage, "getItem").and.throwError("storage unavailable");
    spyOn(localStorage, "setItem").and.throwError("storage unavailable");
    const root = document.documentElement;
    const originalDataset = root.dataset;
    Object.defineProperty(root, "dataset", {
      configurable: true,
      get: () => {
        throw new Error("dataset unavailable");
      }
    });

    try {
      const service = TestBed.inject(SettingsService);

      expect(service.snapshot.theme).toBe("light");
      expect(() => service.setReducedMotion(true)).not.toThrow();
      expect(() => service.setDenseMode(true)).not.toThrow();
      expect(() => service.setLanguage("de")).not.toThrow();
      expect(i18n.setLocale).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(root, "dataset", {
        configurable: true,
        value: originalDataset
      });
    }
  });
});
