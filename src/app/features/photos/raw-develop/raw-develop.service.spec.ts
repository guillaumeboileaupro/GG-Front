/// <reference types="jasmine" />
import { firstValueFrom, of, throwError } from "rxjs";
import { ApiService } from "../../../core/api/api.service";
import { RawDevelopSettings } from "./raw-develop.model";
import { RawDevelopService } from "./raw-develop.service";

describe("RawDevelopService", () => {
  let api: jasmine.SpyObj<ApiService>;
  let service: RawDevelopService;

  const partialSettings = (overrides: Partial<RawDevelopSettings> = {}) =>
    ({
      exposure: 1,
      profile: "PORTRAIT",
      ...overrides
    }) as unknown as RawDevelopSettings;

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<ApiService>("ApiService", [
      "getRawSettings",
      "saveRawSettings",
      "renderRawPreview",
      "exportRawJpeg",
      "listRawPresets",
      "createRawPreset",
      "deleteRawPreset",
      "applyRawPreset"
    ]);
    service = new RawDevelopService(api);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("loads server settings, normalizes them and stores a local copy", async () => {
    api.getRawSettings.and.returnValue(of(partialSettings()) as never);

    const settings = await firstValueFrom(service.loadSettings("photo-1"));

    expect(settings).toEqual(jasmine.objectContaining({ exposure: 1, profile: "portrait" }));
    expect(settings.contrast).toBe(0);
    expect(JSON.parse(localStorage.getItem("gg_raw_settings_photo-1") || "{}")).toEqual(
      jasmine.objectContaining({ exposure: 1, profile: "portrait" })
    );
  });

  it("falls back to local settings or defaults when loading fails", async () => {
    localStorage.setItem(
      "gg_raw_settings_photo-1",
      JSON.stringify({ exposure: 2, profile: "landscape" })
    );
    api.getRawSettings.and.returnValue(throwError(() => new Error("offline")) as never);

    await expectAsync(firstValueFrom(service.loadSettings("photo-1"))).toBeResolvedTo(
      jasmine.objectContaining({ exposure: 2, profile: "landscape" })
    );

    localStorage.setItem("gg_raw_settings_photo-2", "{bad json");
    expect(service.getSettings("photo-2")).toEqual(service.defaults());
  });

  it("saves normalized settings and persists the normalized response", async () => {
    api.saveRawSettings.and.returnValue(of(partialSettings({ exposure: 4, profile: "LANDSCAPE" as never })) as never);

    const saved = await firstValueFrom(
      service.saveSettings("photo-1", partialSettings({ profile: "unknown" as never }))
    );

    expect(api.saveRawSettings).toHaveBeenCalledWith(
      "photo-1",
      jasmine.objectContaining({ exposure: 1, profile: "standard" })
    );
    expect(saved).toEqual(jasmine.objectContaining({ exposure: 4, profile: "landscape" }));
    expect(JSON.parse(localStorage.getItem("gg_raw_settings_photo-1") || "{}")).toEqual(
      jasmine.objectContaining({ exposure: 4, profile: "landscape" })
    );
  });

  it("resets, stores and reads reusable presets locally", () => {
    service.setPreset(partialSettings({ exposure: 3, profile: "LANDSCAPE" as never }));

    expect(service.hasPreset()).toBeTrue();
    expect(service.getPreset()).toEqual(jasmine.objectContaining({ exposure: 3, profile: "landscape" }));
    expect(service.resetSettings("photo-1")).toEqual(service.defaults());
  });

  it("builds preview and export payloads", async () => {
    const previewBlob = new Blob(["preview"], { type: "image/jpeg" });
    const exportBlob = new Blob(["export"], { type: "image/jpeg" });
    api.renderRawPreview.and.returnValue(of(previewBlob) as never);
    api.exportRawJpeg.and.returnValue(of(exportBlob) as never);

    await expectAsync(firstValueFrom(service.renderPreview("photo-1"))).toBeResolvedTo(previewBlob);
    expect(api.renderRawPreview).toHaveBeenCalledWith("photo-1", {});

    await expectAsync(firstValueFrom(service.renderPreview("photo-1", partialSettings()))).toBeResolvedTo(previewBlob);
    expect(api.renderRawPreview).toHaveBeenCalledWith(
      "photo-1",
      jasmine.objectContaining({ settings: jasmine.objectContaining({ profile: "portrait" }) })
    );

    await expectAsync(firstValueFrom(service.exportJpeg("photo-1", partialSettings(), 82))).toBeResolvedTo(exportBlob);
    expect(api.exportRawJpeg).toHaveBeenCalledWith(
      "photo-1",
      jasmine.objectContaining({
        settings: jasmine.objectContaining({ profile: "portrait" }),
        quality: 82,
        allowCompression: true
      })
    );

    await expectAsync(firstValueFrom(service.exportJpeg("photo-1"))).toBeResolvedTo(exportBlob);
    expect(api.exportRawJpeg).toHaveBeenCalledWith(
      "photo-1",
      jasmine.objectContaining({
        settings: undefined
      })
    );
  });

  it("normalizes remote presets and degrades safely on preset failures", async () => {
    api.listRawPresets.and.returnValues(
      of([{ id: "preset-1", name: "Portrait", settings: partialSettings() }]) as never,
      of(undefined as unknown as Array<{ id: string; name: string; settings: RawDevelopSettings }>) as never,
      throwError(() => new Error("offline")) as never
    );

    await expectAsync(firstValueFrom(service.listPresets())).toBeResolvedTo([
      jasmine.objectContaining({
        id: "preset-1",
        name: "Portrait",
        settings: jasmine.objectContaining({ profile: "portrait" })
      })
    ]);
    await expectAsync(firstValueFrom(service.listPresets())).toBeResolvedTo([]);
    await expectAsync(firstValueFrom(service.listPresets())).toBeResolvedTo([]);
  });

  it("normalizes presets and storage fallbacks safely", () => {
    service.setPreset(partialSettings({ profile: undefined, exposure: 3 }));
    expect(service.getPreset()).toEqual(jasmine.objectContaining({ profile: "standard" }));

    localStorage.removeItem("gg_raw_preset");
    expect(service.getPreset()).toBeNull();
  });

  it("creates, deletes and applies presets with safe fallbacks", async () => {
    api.createRawPreset.and.returnValues(
      of({ id: "preset-1", name: "Warm", settings: partialSettings({ profile: "LANDSCAPE" as never }) }) as never,
      throwError(() => new Error("offline")) as never
    );
    api.deleteRawPreset.and.returnValue(throwError(() => new Error("offline")) as never);
    api.applyRawPreset.and.returnValue(of(partialSettings({ exposure: 5 })) as never);

    await expectAsync(firstValueFrom(service.createPreset("   ", partialSettings()))).toBeResolvedTo(null);
    expect(api.createRawPreset).not.toHaveBeenCalled();

    await expectAsync(firstValueFrom(service.createPreset(" Warm ", partialSettings()))).toBeResolvedTo(
      jasmine.objectContaining({
        id: "preset-1",
        name: "Warm",
        settings: jasmine.objectContaining({ profile: "landscape" })
      })
    );
    expect(api.createRawPreset).toHaveBeenCalledWith(
      jasmine.objectContaining({ name: "Warm", settings: jasmine.objectContaining({ profile: "portrait" }) })
    );

    await expectAsync(firstValueFrom(service.createPreset("Warm", partialSettings()))).toBeResolvedTo(null);
    await expectAsync(firstValueFrom(service.deletePreset("preset-1"))).toBeResolvedTo(undefined);
    await expectAsync(firstValueFrom(service.applyPreset("photo-1", "preset-1"))).toBeResolvedTo(
      jasmine.objectContaining({ exposure: 5, profile: "portrait" })
    );
    expect(JSON.parse(localStorage.getItem("gg_raw_settings_photo-1") || "{}")).toEqual(
      jasmine.objectContaining({ exposure: 5, profile: "portrait" })
    );
  });
});
