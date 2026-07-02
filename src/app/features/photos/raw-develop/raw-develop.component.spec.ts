/// <reference types="jasmine" />
import { BehaviorSubject, of, throwError } from "rxjs";
import { ActivatedRoute, Router, convertToParamMap } from "@angular/router";
import { PhotoDto } from "personal-cloud-shared";
import { ApiService } from "../../../core/api/api.service";
import { SnackbarService } from "../../../core/ui/snackbar.service";
import { I18nService, Locale } from "../../../core/utils/i18n.service";
import { RawDevelopSettings } from "./raw-develop.model";
import { RawDevelopComponent } from "./raw-develop.component";
import { RawDevelopService } from "./raw-develop.service";

describe("RawDevelopComponent", () => {
  let route: ActivatedRoute;
  let router: jasmine.SpyObj<Router>;
  let api: jasmine.SpyObj<ApiService>;
  let raw: jasmine.SpyObj<RawDevelopService>;
  let snack: jasmine.SpyObj<SnackbarService>;
  let i18n: jasmine.SpyObj<I18nService> & { locale$: BehaviorSubject<Locale> };
  let createObjectUrlSpy: jasmine.Spy;
  let revokeObjectUrlSpy: jasmine.Spy;

  const settings = (overrides: Partial<RawDevelopSettings> = {}): RawDevelopSettings => ({
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    saturation: 0,
    sharpening: 0,
    noiseReduction: 0,
    lensCorrection: false,
    profile: "standard",
    ...overrides
  });

  const photo = (overrides: Partial<PhotoDto> = {}): PhotoDto => ({
    id: "photo-1",
    ownerId: "owner-1",
    fileId: "file-1",
    originalName: "capture.dng",
    mimeType: "image/x-raw",
    ...overrides
  });

  const imageBlob = () => new Blob(["img"], { type: "image/jpeg" });

  const attachCanvas = (component: RawDevelopComponent, width = 4, height = 4) => {
    const pixels = new Uint8ClampedArray(width * height * 4).fill(100);
    const context = {
      clearRect: jasmine.createSpy("clearRect"),
      drawImage: jasmine.createSpy("drawImage"),
      getImageData: jasmine.createSpy("getImageData").and.returnValue({ data: pixels }),
      putImageData: jasmine.createSpy("putImageData"),
      save: jasmine.createSpy("save"),
      setLineDash: jasmine.createSpy("setLineDash"),
      lineWidth: 0,
      strokeStyle: "",
      beginPath: jasmine.createSpy("beginPath"),
      moveTo: jasmine.createSpy("moveTo"),
      lineTo: jasmine.createSpy("lineTo"),
      stroke: jasmine.createSpy("stroke"),
      fillStyle: "",
      arc: jasmine.createSpy("arc"),
      fill: jasmine.createSpy("fill"),
      restore: jasmine.createSpy("restore")
    };
    const canvas = {
      width,
      height,
      getContext: jasmine.createSpy("getContext").and.returnValue(context),
      getBoundingClientRect: () => ({ left: 0, top: 0, width, height }),
      setPointerCapture: jasmine.createSpy("setPointerCapture"),
      hasPointerCapture: jasmine.createSpy("hasPointerCapture").and.returnValue(true),
      releasePointerCapture: jasmine.createSpy("releasePointerCapture")
    } as unknown as HTMLCanvasElement;
    component.previewCanvas = { nativeElement: canvas } as never;
    return { canvas, context, pixels };
  };

  const createComponent = (photoId: string | null = "photo-1") => {
    route = {
      snapshot: {
        paramMap: convertToParamMap(photoId ? { id: photoId } : {})
      }
    } as ActivatedRoute;
    return new RawDevelopComponent(route, router, api, raw, snack, i18n);
  };

  beforeEach(() => {
    jasmine.clock().install();
    router = jasmine.createSpyObj<Router>("Router", ["navigateByUrl"]);
    api = jasmine.createSpyObj<ApiService>("ApiService", ["getPhoto", "getPhotoThumbnail"]);
    raw = jasmine.createSpyObj<RawDevelopService>("RawDevelopService", [
      "defaults",
      "renderPreview",
      "loadSettings",
      "listPresets",
      "saveSettings",
      "resetSettings",
      "exportJpeg",
      "applyPreset",
      "createPreset",
      "deletePreset",
      "setPreset"
    ]);
    snack = jasmine.createSpyObj<SnackbarService>("SnackbarService", ["show"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]) as never;
    i18n.locale$ = new BehaviorSubject<Locale>("fr");
    i18n.t.and.callFake((key: string) => key);
    raw.defaults.and.returnValue(settings());
    raw.renderPreview.and.returnValue(of(imageBlob()) as never);
    raw.loadSettings.and.returnValue(of(settings({ exposure: 12 })) as never);
    raw.listPresets.and.returnValue(
      of([{ id: "preset-1", name: "Warm", settings: settings({ temperature: 20 }) }]) as never
    );
    createObjectUrlSpy = spyOn(URL, "createObjectURL").and.returnValues(
      "blob:file",
      "blob:preview",
      "blob:export",
      "blob:fallback"
    );
    revokeObjectUrlSpy = spyOn(URL, "revokeObjectURL");
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    i18n.locale$.complete();
  });

  it("shows a not found error when the route has no photo id", () => {
    const component = createComponent(null);

    component.ngOnInit();

    expect(component.error).toBe("raw.error.notFound");
    expect(component.loading).toBeFalse();
    expect(api.getPhoto).not.toHaveBeenCalled();
  });

  it("loads a RAW photo, settings and presets", () => {
    const component = createComponent();
    api.getPhoto.and.returnValue(of(photo()) as never);

    component.ngOnInit();

    expect(component.photo?.id).toBe("photo-1");
    expect(component.rawUnavailable).toBeFalse();
    expect(component.fileUrl).toBe("blob:file");
    expect(component.settings.exposure).toBe(12);
    expect(component.presets.length).toBe(1);
    expect(component.selectedPresetId).toBe("preset-1");
    expect(component.loading).toBeFalse();
  });

  it("marks non RAW photos unavailable and handles photo loading failures", () => {
    const component = createComponent();
    api.getPhoto.and.returnValue(of(photo({ originalName: "photo.jpg", mimeType: "image/jpeg" })) as never);

    component.ngOnInit();
    expect(component.rawUnavailable).toBeTrue();
    expect(raw.renderPreview).not.toHaveBeenCalled();

    const failed = createComponent();
    api.getPhoto.and.returnValue(throwError(() => new Error("boom")) as never);
    failed.ngOnInit();
    expect(failed.error).toBe("raw.error.loadFailed");
    expect(failed.loading).toBeFalse();
  });

  it("falls back to thumbnails when preview loading fails or is not renderable", () => {
    const component = createComponent();
    component.photo = photo();
    raw.renderPreview.and.returnValue(of(new Blob(["bad"], { type: "text/plain" })) as never);
    api.getPhotoThumbnail.and.returnValue(of(imageBlob()) as never);

    (component as unknown as { loadFile: (id: string) => void }).loadFile("photo-1");

    expect(api.getPhotoThumbnail).toHaveBeenCalledWith("photo-1");
    expect(component.fileUrl).toBe("blob:file");

    const failed = createComponent();
    failed.photo = photo();
    api.getPhotoThumbnail.and.returnValue(throwError(() => new Error("offline")) as never);
    failed.onPreviewSourceError();
    expect(failed.error).toBe("raw.error.previewUnavailable");
  });

  it("applies, resets, cancels and toggles before-after mode", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings({ exposure: 5 });
    raw.saveSettings.and.returnValue(of(settings({ exposure: 8 })) as never);
    raw.resetSettings.and.returnValue(settings());

    component.apply();
    expect(raw.saveSettings).toHaveBeenCalledWith("photo-1", jasmine.objectContaining({ exposure: 5 }));
    expect(raw.setPreset).toHaveBeenCalledWith(jasmine.objectContaining({ exposure: 8 }));
    expect(snack.show).toHaveBeenCalledWith("raw.status.settingsSaved", "success");
    jasmine.clock().tick(0);
    expect(raw.renderPreview).toHaveBeenCalledWith("photo-1", jasmine.objectContaining({ exposure: 8 }));

    component.reset();
    expect(raw.resetSettings).toHaveBeenCalledWith("photo-1");
    expect(component.localTool).toBe("none");

    component.toggleBeforeAfter();
    expect(component.showBefore).toBeTrue();

    component.cancel();
    expect(router.navigateByUrl).toHaveBeenCalledWith("/photos");
  });

  it("surfaces apply and preview errors", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings();
    raw.saveSettings.and.returnValue(throwError(() => new Error("offline")) as never);
    raw.renderPreview.and.returnValue(throwError(() => new Error("offline")) as never);

    component.apply();
    expect(snack.show).toHaveBeenCalledWith("raw.error.saveFailed", "error");

    component.onSettingChange();
    jasmine.clock().tick(250);
    expect(component.error).toBe("raw.error.previewUnavailable");
  });

  it("exports JPEGs and reports unavailable or failed exports", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings();
    const anchor = { href: "", download: "", click: jasmine.createSpy("click") };
    spyOn(document, "createElement").and.returnValue(anchor as unknown as HTMLAnchorElement);
    raw.exportJpeg.and.returnValues(
      of(new Blob(["jpeg"], { type: "image/jpeg" })) as never,
      of(new Blob([])) as never,
      throwError(() => new Error("offline")) as never
    );

    component.exportJpeg();
    expect(anchor.download).toBe("raw-photo-1.jpg");
    expect(anchor.click).toHaveBeenCalled();
    expect(component.exporting).toBeFalse();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:file");

    component.exportJpeg();
    expect(snack.show).toHaveBeenCalledWith("raw.error.exportUnavailable", "error");

    component.exportJpeg();
    expect(snack.show).toHaveBeenCalledWith("raw.error.exportFailed", "error");
    expect(component.exporting).toBeFalse();
  });

  it("exports PNG files when the rendered blob is png", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings();
    const anchor = { href: "", download: "", click: jasmine.createSpy("click") };
    spyOn(document, "createElement").and.returnValue(anchor as unknown as HTMLAnchorElement);
    raw.exportJpeg.and.returnValue(of(new Blob(["png"], { type: "image/png" })) as never);

    component.exportJpeg();

    expect(anchor.download).toBe("raw-photo-1.png");
    expect(anchor.click).toHaveBeenCalled();
  });

  it("applies, saves and deletes presets", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings();
    component.selectedPresetId = "preset-1";
    component.presets = [{ id: "preset-1", name: "Warm", settings: settings() }];
    raw.applyPreset.and.returnValue(of(settings({ exposure: 10 })) as never);
    raw.createPreset.and.returnValues(
      of(null) as never,
      of({ id: "preset-2", name: "Cool", settings: settings({ temperature: -10 }) }) as never
    );
    raw.deletePreset.and.returnValue(of(undefined) as never);

    component.applyPreset();
    expect(component.applyingPreset).toBeFalse();
    expect(component.settings.exposure).toBe(10);
    expect(snack.show).toHaveBeenCalledWith("raw.status.presetApplied", "success");

    component.savePreset();
    expect(snack.show).toHaveBeenCalledWith("raw.error.presetNameRequired", "error");

    component.presetName = "Cool";
    component.savePreset();
    expect(component.selectedPresetId).toBe("preset-2");
    expect(component.presetName).toBe("");

    component.deletePreset();
    expect(component.presets.map((preset) => preset.id)).toEqual(["preset-1"]);
    expect(snack.show).toHaveBeenCalledWith("raw.status.presetDeleted", "success");
  });

  it("clears selected preset after deleting the last preset", () => {
    const component = createComponent();
    component.selectedPresetId = "preset-1";
    component.presets = [{ id: "preset-1", name: "Warm", settings: settings() }];
    raw.deletePreset.and.returnValue(of(undefined) as never);

    component.deletePreset();

    expect(component.presets).toEqual([]);
    expect(component.selectedPresetId).toBe("");
  });

  it("handles preset application failures and no-op guards", () => {
    const component = createComponent();

    component.apply();
    component.reset();
    component.exportJpeg();
    component.applyPreset();
    component.savePreset();
    component.deletePreset();
    expect(raw.saveSettings).not.toHaveBeenCalled();

    component.photo = photo();
    component.selectedPresetId = "preset-1";
    raw.applyPreset.and.returnValue(throwError(() => new Error("offline")) as never);
    component.applyPreset();
    expect(component.applyingPreset).toBeFalse();
    expect(snack.show).toHaveBeenCalledWith("raw.error.presetUnavailable", "error");
  });

  it("updates raw descriptions and local adjustment state", () => {
    const component = createComponent();

    component.onFilenameExampleChange("sample.dng");
    expect(component.rawDetected).toBeTrue();
    expect(component.rawDescription).toBe("raw.desc.dng");

    component.onFilenameExampleChange("sample.jpg");
    expect(component.rawDetected).toBeFalse();
    expect(component.rawDescription).toBe("");
    expect(component.sliderLabel(4)).toBe("+4");
    expect(component.sliderLabel(-2)).toBe("-2");

    component.setLocalTool("brush");
    expect(component.localTool).toBe("brush");
    component.setLocalTool("brush");
    expect(component.localTool).toBe("none");
  });

  it("subscribes to locale changes during initialization", () => {
    const component = createComponent();
    api.getPhoto.and.returnValue(of(photo({ originalName: "photo.jpg", mimeType: "image/jpeg" })) as never);

    component.ngOnInit();
    expect(component.notice).toBe("raw.notice");

    component.onFilenameExampleChange("sample.dng");
    i18n.locale$.next("en");
    expect(component.rawDescription).toBe("raw.desc.dng");
  });

  it("loads preview images into the canvas and renders local adjustments", () => {
    const component = createComponent();
    component.photo = photo();
    component.localExposure = 40;
    component.localSaturation = 20;
    component.localWarmth = 10;
    const { canvas, context } = attachCanvas(component, 4, 2);
    const image = { naturalWidth: 4, naturalHeight: 2 } as HTMLImageElement;

    component.onPreviewSourceLoad({ target: image } as never);

    expect(canvas.width).toBe(4);
    expect(canvas.height).toBe(2);
    expect(context.drawImage).toHaveBeenCalled();
    expect(context.putImageData).toHaveBeenCalled();
  });

  it("paints brush masks and gradient masks from pointer events", () => {
    const component = createComponent();
    component.photo = photo();
    const { canvas } = attachCanvas(component, 10, 10);
    (component as unknown as { brushMask: Float32Array; gradientMask: Float32Array }).brushMask = new Float32Array(100);
    (component as unknown as { brushMask: Float32Array; gradientMask: Float32Array }).gradientMask = new Float32Array(100);
    spyOn(window, "requestAnimationFrame").and.callFake((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });

    component.localTool = "brush";
    component.brushSize = 2;
    component.brushFlow = 100;
    component.onPreviewPointerDown({ clientX: 5, clientY: 5, pointerId: 7 } as PointerEvent);
    component.onPreviewPointerMove({ clientX: 6, clientY: 5, pointerId: 7 } as PointerEvent);
    component.onPreviewPointerLeave();
    component.onPreviewPointerUp({ pointerId: 7 } as PointerEvent);

    const privateComponent = component as unknown as {
      brushMask: Float32Array;
      gradientMask: Float32Array;
    };
    expect(Array.from(privateComponent.brushMask).some((value) => value > 0)).toBeTrue();
    expect(canvas.setPointerCapture).toHaveBeenCalledWith(7);
    expect(canvas.releasePointerCapture).toHaveBeenCalledWith(7);

    component.localTool = "gradient";
    component.onPreviewPointerDown({ clientX: 1, clientY: 1, pointerId: 8 } as PointerEvent);
    component.onPreviewPointerMove({ clientX: 9, clientY: 1, pointerId: 8 } as PointerEvent);
    component.onPreviewPointerUp({ pointerId: 8 } as PointerEvent);
    expect(Array.from(privateComponent.gradientMask).some((value) => value > 0)).toBeTrue();
  });

  it("clears local masks and ignores invalid preview inputs", () => {
    const component = createComponent();
    attachCanvas(component, 3, 3);
    const privateComponent = component as unknown as {
      brushMask: Float32Array;
      gradientMask: Float32Array;
      gradientStart: { x: number; y: number } | null;
      gradientEnd: { x: number; y: number } | null;
    };
    privateComponent.brushMask = new Float32Array([1, 1, 1]);
    privateComponent.gradientMask = new Float32Array([1, 1, 1]);
    privateComponent.gradientStart = { x: 1, y: 1 };
    privateComponent.gradientEnd = { x: 2, y: 2 };
    spyOn(window, "requestAnimationFrame").and.returnValue(1);

    component.clearLocalMask();
    expect(Array.from(privateComponent.brushMask)).toEqual([0, 0, 0]);
    expect(Array.from(privateComponent.gradientMask)).toEqual([0, 0, 0]);
    expect(privateComponent.gradientStart).toBeNull();
    expect(privateComponent.gradientEnd).toBeNull();

    component.onPreviewSourceLoad({ target: { naturalWidth: 0, naturalHeight: 2 } } as never);
    component.onPreviewPointerDown({ clientX: Number.NaN, clientY: 1, pointerId: 1 } as PointerEvent);
  });

  it("handles thumbnail fallback success and ignores repeated preview source errors", () => {
    const component = createComponent();
    component.photo = photo();
    component.fileUrl = "blob:old-file";
    api.getPhotoThumbnail.and.returnValue(of(imageBlob()) as never);

    component.onPreviewSourceError();
    (component as unknown as { previewSourceFallbackTried: boolean }).previewSourceFallbackTried = true;
    component.onPreviewSourceError();

    expect(api.getPhotoThumbnail).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:old-file");
    expect(component.fileUrl).toBe("blob:file");
    expect(component.error).toBe("");
  });

  it("replaces preview urls and renders local masks without adjustments or overlay", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings();
    component.previewUrl = "blob:old-preview";
    component.showLocalMask = false;
    component.localExposure = 0;
    component.localSaturation = 0;
    component.localWarmth = 0;
    const { context } = attachCanvas(component, 2, 2);
    (component as unknown as { sourceImage: HTMLImageElement }).sourceImage = {
      naturalWidth: 2,
      naturalHeight: 2
    } as HTMLImageElement;
    const privateComponent = component as unknown as {
      brushMask: Float32Array;
      gradientMask: Float32Array;
      gradientStart: { x: number; y: number } | null;
      gradientEnd: { x: number; y: number } | null;
      renderPreviewCanvas: () => void;
    };
    privateComponent.brushMask = new Float32Array([1, 0, 0, 0]);
    privateComponent.gradientMask = new Float32Array([0, 0, 0, 0]);
    privateComponent.gradientStart = { x: 0, y: 0 };
    privateComponent.gradientEnd = { x: 1, y: 1 };

    component.onSettingChange();
    jasmine.clock().tick(250);
    privateComponent.renderPreviewCanvas();

    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:old-preview");
    expect(component.previewUrl).toBe("blob:file");
    expect(context.putImageData).toHaveBeenCalled();
    expect(context.lineTo).toHaveBeenCalledWith(1, 1);
  });

  it("renders masked local exposure, saturation, warmth and overlay adjustments", () => {
    const component = createComponent();
    component.photo = photo();
    component.localExposure = 40;
    component.localSaturation = 25;
    component.localWarmth = 20;
    component.showLocalMask = true;
    const { context, pixels } = attachCanvas(component, 2, 2);
    (component as unknown as { sourceImage: HTMLImageElement }).sourceImage = {
      naturalWidth: 2,
      naturalHeight: 2
    } as HTMLImageElement;
    const privateComponent = component as unknown as {
      brushMask: Float32Array;
      gradientMask: Float32Array;
      gradientStart: { x: number; y: number } | null;
      gradientEnd: { x: number; y: number } | null;
      renderPreviewCanvas: () => void;
    };
    privateComponent.brushMask = new Float32Array([1, 0.5, 0, 0]);
    privateComponent.gradientMask = new Float32Array([0, 0, 0, 0.75]);
    privateComponent.gradientStart = null;
    privateComponent.gradientEnd = null;

    privateComponent.renderPreviewCanvas();

    expect(context.putImageData).toHaveBeenCalled();
    expect(pixels[0]).not.toBe(100);
    expect(pixels[4]).not.toBe(100);
    expect(pixels[12]).not.toBe(100);
  });

  it("covers private numeric helpers and fallback render branches", () => {
    const component = createComponent();
    const privateComponent = component as unknown as {
      toByte: (value: number) => number;
      clamp: (value: number, min: number, max: number) => number;
      loadSettings: (id: string) => void;
      loadFile: (id: string) => void;
    };

    expect(privateComponent.toByte(260.4)).toBe(255);
    expect(privateComponent.toByte(-1)).toBe(0);
    expect(privateComponent.clamp(10, 0, 5)).toBe(5);

    raw.loadSettings.and.returnValue(throwError(() => new Error("offline")) as never);
    component.photo = photo();
    privateComponent.loadSettings("photo-1");
    expect(component.settings).toEqual(settings());

    raw.renderPreview.and.returnValue(throwError(() => new Error("offline")) as never);
    api.getPhotoThumbnail.and.returnValue(of(new Blob(["bad"], { type: "text/plain" })) as never);
    privateComponent.loadFile("photo-1");
    expect(component.error).toBe("raw.error.previewUnavailable");
  });

  it("handles invalid render blobs and thumbnail fallback blobs", () => {
    const component = createComponent();
    component.photo = photo();
    component.settings = settings();
    raw.renderPreview.and.returnValue(of(new Blob(["bad"], { type: "text/plain" })) as never);

    component.onSettingChange();
    jasmine.clock().tick(250);
    expect(component.error).toBe("raw.error.previewUnavailable");

    api.getPhotoThumbnail.and.returnValue(of(new Blob(["bad"], { type: "text/plain" })) as never);
    component.onPreviewSourceError();
    expect(component.error).toBe("raw.error.previewUnavailable");
  });

  it("ignores local render and pointer actions without a valid canvas point", () => {
    const component = createComponent();
    spyOn(window, "requestAnimationFrame").and.callFake((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });

    expect(() => component.onLocalControlChange()).not.toThrow();
    expect(() => component.onPreviewPointerDown({ clientX: 1, clientY: 1, pointerId: 1 } as PointerEvent)).not.toThrow();
    expect(() => component.onPreviewPointerUp({ pointerId: 1 } as PointerEvent)).not.toThrow();

    const canvas = {
      width: 4,
      height: 4,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 4 })
    } as unknown as HTMLCanvasElement;
    component.previewCanvas = { nativeElement: canvas } as never;
    component.localTool = "brush";

    component.onPreviewPointerDown({ clientX: 1, clientY: 1, pointerId: 2 } as PointerEvent);
    component.onPreviewPointerMove({ clientX: 1, clientY: 1, pointerId: 2 } as PointerEvent);

    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
  });

  it("covers description and preview guard branches", () => {
    const component = createComponent();

    component.onFilenameExampleChange("capture");
    expect(component.rawDetected).toBeFalse();
    expect(component.rawDescription).toBe("");

    component.onPreviewSourceLoad({ target: null } as never);
    component.onPreviewSourceLoad({ target: { naturalWidth: Number.NaN, naturalHeight: 2 } } as never);
    component.onPreviewPointerLeave();
    component.onPreviewPointerUp({ pointerId: 1 } as PointerEvent);

    const canvas = {
      width: 1,
      height: 1,
      hasPointerCapture: jasmine.createSpy("hasPointerCapture").and.returnValue(false),
      releasePointerCapture: jasmine.createSpy("releasePointerCapture")
    } as unknown as HTMLCanvasElement;
    component.previewCanvas = { nativeElement: canvas } as never;
    component.onPreviewPointerUp({ pointerId: 1 } as PointerEvent);

    expect(canvas.releasePointerCapture).not.toHaveBeenCalled();
  });

  it("revokes generated urls and pending timers on destroy", () => {
    const component = createComponent();
    component.photo = photo();
    component.fileUrl = "blob:file";
    component.previewUrl = "blob:preview";
    component.onSettingChange();
    (component as unknown as { localRenderFrame: number }).localRenderFrame = 1;
    spyOn(window, "cancelAnimationFrame");

    component.ngOnDestroy();

    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:file");
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:preview");
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(1);
  });
});
