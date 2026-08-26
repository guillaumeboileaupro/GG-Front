import { HttpEventType, HttpResponse } from "@angular/common/http";
import { ActivatedRoute, Router } from "@angular/router";
import { BehaviorSubject, of, Subject, throwError } from "rxjs";
import { FileItemDto, PaginatedResponseDto, PhotoDto } from "gg-shared";
import * as L from "leaflet";
import { ApiService, StorageVolumeDto } from "../../core/api/api.service";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { I18nService } from "../../core/utils/i18n.service";
import { RawDevelopService } from "./raw-develop/raw-develop.service";
import { RawDevelopSettings } from "./raw-develop/raw-develop.model";
import { PhotosComponent } from "./photos.component";

describe("PhotosComponent", () => {
  let component: PhotosComponent;
  let api: jasmine.SpyObj<ApiService>;
  let snack: jasmine.SpyObj<SnackbarService>;
  let raw: jasmine.SpyObj<RawDevelopService>;
  let router: jasmine.SpyObj<Router>;
  let i18n: jasmine.SpyObj<I18nService>;
  let queryParams$: BehaviorSubject<Record<string, string>>;
  let urlCounter = 0;

  const rawSettings: RawDevelopSettings = {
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
    profile: "standard"
  };

  const makePhoto = (overrides: Partial<PhotoDto> = {}): PhotoDto => ({
    id: "photo-1",
    ownerId: "owner-1",
    fileId: "file-1",
    filename: "photo-1.jpg",
    originalName: "IMG_0001.jpg",
    mimeType: "image/jpeg",
    createdAt: "2026-01-01T10:00:00.000Z",
    width: 400,
    height: 300,
    ...overrides
  });

  const createComponent = () => {
    component = new PhotosComponent(
      api,
      snack,
      raw,
      router,
      { queryParams: queryParams$.asObservable() } as unknown as ActivatedRoute,
      i18n
    );
    spyOn(component as unknown as { canDecodeImageBlob: (blob: Blob) => Promise<boolean> }, "canDecodeImageBlob").and.resolveTo(true);
    return component;
  };

  beforeEach(() => {
    localStorage.removeItem("photosVolume");
    localStorage.removeItem("photosScanEnabled");
    urlCounter = 0;
    queryParams$ = new BehaviorSubject<Record<string, string>>({});
    api = jasmine.createSpyObj<ApiService>("ApiService", [
      "getTimeline",
      "listDriveVolumes",
      "scanPhotos",
      "uploadPhotos",
      "getPhotoThumbnail",
      "getPhotoFile",
      "downloadPhoto",
      "deletePhoto",
      "listFolders",
      "moveFile",
      "updatePhoto"
    ]);
    snack = jasmine.createSpyObj<SnackbarService>("SnackbarService", ["show"]);
    raw = jasmine.createSpyObj<RawDevelopService>("RawDevelopService", [
      "renderPreview",
      "hasPreset",
      "getSettings",
      "setPreset",
      "resetSettings"
    ]);
    router = jasmine.createSpyObj<Router>("Router", ["navigate"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);

    i18n.t.and.callFake((key: string, _fallback?: string, params?: Record<string, unknown>) => {
      return params ? `${key}:${JSON.stringify(params)}` : key;
    });
    api.getTimeline.and.returnValue(of({ items: [] }));
    api.listDriveVolumes.and.returnValue(of({ items: [] }));
    api.scanPhotos.and.returnValue(of({ scanned: 0, added: 0, skipped: 0, volumeCount: 0, durationMs: 0 }));
    api.uploadPhotos.and.returnValue(of(new HttpResponse({ body: {} })));
    api.getPhotoThumbnail.and.returnValue(of(new Blob(["thumb"], { type: "image/jpeg" })));
    api.getPhotoFile.and.returnValue(of(new Blob(["file"], { type: "image/jpeg" })));
    api.downloadPhoto.and.returnValue(of(new HttpResponse({ body: new Blob(["download"], { type: "image/jpeg" }) })));
    api.deletePhoto.and.returnValue(of(void 0));
    api.listFolders.and.returnValue(of({ items: [], page: 1, pageSize: 50, total: 0 }));
    api.moveFile.and.returnValue(of({ id: "file-1" } as FileItemDto));
    api.updatePhoto.and.callFake((_id: string, payload) =>
      of(makePhoto({
        description: payload.description,
        locationName: payload.locationName,
        locationCity: payload.locationCity,
        locationCountry: payload.locationCountry,
        locationLat: payload.locationLat ?? undefined,
        locationLng: payload.locationLng ?? undefined,
        locationPlaceId: payload.locationPlaceId,
        manualKeywords: payload.manualKeywords,
        isFavorite: payload.isFavorite
      }))
    );
    raw.renderPreview.and.returnValue(of(new Blob(["raw"], { type: "image/jpeg" })));
    raw.hasPreset.and.returnValue(true);
    raw.getSettings.and.returnValue(rawSettings);

    spyOn(L.Icon.Default, "mergeOptions").and.stub();
    spyOn(URL, "createObjectURL").and.callFake(() => `blob:test-${++urlCounter}`);
    spyOn(URL, "revokeObjectURL").and.stub();
  });

  afterEach(() => {
    component?.ngOnDestroy();
    localStorage.removeItem("photosVolume");
    localStorage.removeItem("photosScanEnabled");
  });

  it("loads photos, filters them and builds date and disk groups", () => {
    const paris = makePhoto({
      id: "paris",
      fileId: "file-paris",
      filename: "paris.jpg",
      locationCity: "Paris",
      manualKeywords: ["Trip"],
      diskId: "nas-1",
      diskLabel: "NAS",
      storageType: "nas"
    });
    const lyon = makePhoto({
      id: "lyon",
      fileId: "file-lyon",
      filename: "lyon.jpg",
      locationCity: "Lyon",
      diskId: "local-1",
      diskLabel: "Local",
      storageType: "local"
    });
    api.getTimeline.and.returnValue(of({ items: [paris, lyon] }));
    createComponent();

    component.selected.add("lyon");
    component.loadPhotos();
    component.searchTerm = "trip";
    component.applyFilter();

    expect(component.loading).toBeFalse();
    expect(component.filtered).toEqual([paris]);
    expect(component.groups.length).toBe(1);
    expect(component.diskGroups.map((group) => group.label)).toEqual(["NAS"]);
    expect(component.selected.has("lyon")).toBeFalse();
    expect(component.storageBadge(paris)).toBe("photos.storage.nas");
    expect(component.storageTypeLabel(undefined)).toBe("photos.storage.unknown");
    expect(component.tileAspectRatio(paris)).toBe("400 / 300");
  });

  it("handles photo loading errors and invalid date helpers", () => {
    api.getTimeline.and.returnValue(throwError(() => new Error("offline")));
    createComponent();

    component.loadPhotos();

    expect(component.loading).toBeFalse();
    expect(component.errorFriendly).toBe("photos.error.loadFailed");
    expect(component.photoDate(makePhoto({ createdAt: "invalid" }))).toBeNull();
    expect(component.dateLabel(null)).toBe("photos.date.none");
    expect(component.photoLabel(makePhoto({ filename: "", originalName: "" }), 2)).toBe("Photo 3");
    expect(component.format(null)).toBe("");
  });

  it("initializes volumes, scan preference and opens a queried photo when data is ready", () => {
    const queried = makePhoto({ id: "queried", fileId: "file-queried" });
    const volume: StorageVolumeDto = { id: "volume-1", label: "NAS", isDefault: true, storageType: "nas" };
    localStorage.setItem("photosVolume", "volume-1");
    localStorage.setItem("photosScanEnabled", "true");
    api.getTimeline.and.returnValue(of({ items: [queried] }));
    api.listDriveVolumes.and.returnValue(of({ items: [volume] }));
    createComponent();

    component.ngOnInit();
    queryParams$.next({ fileId: "file-queried" });

    expect(component.selectedVolumeId).toBe("volume-1");
    expect(component.scanEnabled).toBeTrue();
    expect(api.scanPhotos).toHaveBeenCalled();
    expect(component.viewerOpen).toBeTrue();
    expect(component.activePhoto).toBe(queried);
  });

  it("supports tab, view mode and selection flows", () => {
    const first = makePhoto({ id: "first" });
    const second = makePhoto({ id: "second" });
    createComponent();
    component.filtered = [first, second];

    component.toggleSelectionMode();
    component.toggleSelect("first");
    component.onTileClick(second, new MouseEvent("click"));
    component.setTab("albums");
    component.onViewModeChange({ target: { value: "disk" } } as unknown as Event);
    component.toggleDiskGroup({ key: "disk-1", label: "Disk", items: [] });

    expect(component.hasSelection()).toBeFalse();
    expect(component.selectionMode).toBeFalse();
    expect(component.viewMode).toBe("disk");
    expect(component.isDiskExpanded({ key: "disk-1", label: "Disk", items: [] })).toBeTrue();
  });

  it("uploads picked files with progress and reloads photos on completion", () => {
    const upload$ = new Subject<{ type: HttpEventType; loaded?: number; total?: number }>();
    const file = new File(["image"], "image.jpg", { type: "image/jpeg" });
    api.uploadPhotos.and.returnValue(upload$ as never);
    createComponent();
    spyOn(component, "loadPhotos").and.stub();

    component.selectedVolumeId = "volume-1";
    component.onFilesPicked([file]);
    upload$.next({ type: HttpEventType.UploadProgress, loaded: 50, total: 100 });
    upload$.next({ type: HttpEventType.Response });

    expect(api.uploadPhotos).toHaveBeenCalledWith([file], "volume-1");
    expect(component.uploading).toBeFalse();
    expect(component.uploadProgress).toBe(0);
    expect(component.loadPhotos).toHaveBeenCalled();
    expect(snack.show).toHaveBeenCalledWith('photos.status.importDone:{"count":1}', "success");
  });

  it("handles upload errors and drag/drop extraction fallback", async () => {
    const file = new File(["image"], "drop.jpg", { type: "image/jpeg" });
    api.uploadPhotos.and.returnValue(throwError(() => new Error("failed")));
    createComponent();

    const event = {
      preventDefault: jasmine.createSpy("preventDefault"),
      stopPropagation: jasmine.createSpy("stopPropagation"),
      dataTransfer: { items: [], files: [file] }
    } as unknown as DragEvent;
    await component.onDrop(event);

    expect(component.dragActive).toBeFalse();
    expect(api.uploadPhotos).toHaveBeenCalledWith([file], null);
    expect(snack.show).toHaveBeenCalledWith("photos.error.importFailed", "error");
  });

  it("persists volume and scan choices", () => {
    createComponent();

    component.onVolumeChange({ target: { value: "volume-2" } } as unknown as Event);
    component.toggleScan({ target: { checked: false } } as unknown as Event);
    component.toggleScan({ target: { checked: true } } as unknown as Event);

    expect(localStorage.getItem("photosVolume")).toBe("volume-2");
    expect(localStorage.getItem("photosScanEnabled")).toBe("true");
    expect(api.scanPhotos).toHaveBeenCalled();
    expect(component.scanStatus).toContain("photos.scan.done");
  });

  it("reports scan failures without leaving loading state enabled", () => {
    api.scanPhotos.and.returnValue(throwError(() => new Error("scan failed")));
    createComponent();

    component.runScan();

    expect(component.scanLoading).toBeFalse();
    expect(component.scanStatus).toBe("photos.scan.failed");
    expect(snack.show).toHaveBeenCalledWith("photos.scan.failed", "error");
  });

  it("opens viewer, navigates images and controls zoom and rotation", () => {
    const first = makePhoto({ id: "first", description: "A" });
    const second = makePhoto({ id: "second", description: "B", width: 100, height: 250 });
    createComponent();
    component.filtered = [first, second];

    component.openViewerAt(0);
    component.nextPhoto();
    component.toggleViewerInfo();
    component.zoomIn();
    component.rotateRight();
    component.startPan(new MouseEvent("mousedown", { clientX: 10, clientY: 10 }));
    component.onDocumentMouseMove(new MouseEvent("mousemove", { clientX: 20, clientY: 30 }));
    component.onViewerDoubleClick();
    expect(component.viewerRotation).toBe(90);
    expect(component.viewerTransform().transform).toContain("rotate(90deg)");
    component.prevPhoto();
    component.onKeyDown(new KeyboardEvent("keydown", { key: "Escape" }));

    expect(api.getPhotoFile).toHaveBeenCalled();
    expect(component.viewerOpen).toBeFalse();
    expect(component.editDescription).toBe("A");
  });

  it("handles image load errors with one decode fallback then retry state", () => {
    const photo = makePhoto({ id: "broken" });
    createComponent();
    component.filtered = [photo];
    component.photos = [photo];
    component.openViewerAt(0);
    (component as unknown as { fileUrls: Map<string, string> }).fileUrls.set("broken", "blob:broken");

    component.onViewerImageError();
    api.getPhotoFile.calls.reset();
    component.onViewerImageError();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:broken");
    expect((component as unknown as { fileFailed: Set<string> }).fileFailed.has("broken")).toBeTrue();
  });

  it("loads thumbnails and falls back to raw previews when regular thumbnails fail", () => {
    const rawPhoto = makePhoto({ id: "raw-1", filename: "raw-1.dng", originalName: "raw-1.dng", mimeType: "image/x-adobe-dng" });
    api.getPhotoThumbnail.and.returnValue(throwError(() => new Error("missing thumb")));
    createComponent();

    expect(component.thumbUrlFor(rawPhoto)).toBe("");

    expect(raw.renderPreview).toHaveBeenCalledWith("raw-1");
    expect((component as unknown as { thumbUrls: Map<string, string> }).thumbUrls.get("raw-1")).toBe("blob:test-1");
  });

  it("downloads, shares, deletes and moves photos", () => {
    const photo = makePhoto({ id: "photo-1", fileId: "drive-file-1", originalName: "share.jpg" });
    createComponent();
    component.photos = [photo];
    component.filtered = [photo];
    component.selected.add("photo-1");
    spyOn(component, "loadPhotos").and.stub();
    spyOn(document.body, "appendChild").and.callThrough();

    component.downloadSelected();
    component.openShare(["photo-1"]);
    component.closeSharePanel();
    component.openDeleteDialog(["photo-1"]);
    component.confirmDelete();
    component.openInDrive(photo);
    component.openMoveDialog(["photo-1"]);
    component.moveToFolder("folder-1");

    expect(api.downloadPhoto).toHaveBeenCalledWith("photo-1");
    expect(api.deletePhoto).toHaveBeenCalledWith("photo-1");
    expect(api.listFolders).toHaveBeenCalled();
    expect(api.moveFile).toHaveBeenCalledWith("drive-file-1", "folder-1");
    expect(router.navigate).toHaveBeenCalledWith(["/drive"], { queryParams: { select: "drive-file-1" } });
    expect(component.loadPhotos).toHaveBeenCalled();
    expect(component.sharePanelOpen).toBeFalse();
  });

  it("handles action errors for download, delete, folder load and move", () => {
    const photo = makePhoto({ id: "photo-1", fileId: "drive-file-1" });
    api.downloadPhoto.and.returnValue(throwError(() => new Error("download")));
    api.deletePhoto.and.returnValue(throwError(() => new Error("delete")));
    api.listFolders.and.returnValue(throwError(() => new Error("folders")));
    api.moveFile.and.returnValue(throwError(() => new Error("move")));
    createComponent();
    component.photos = [photo];

    component.download(photo);
    component.openDeleteDialog(["photo-1"]);
    component.confirmDelete();
    component.openMoveDialog(["photo-1"]);
    component.pendingMoveIds = ["photo-1"];
    component.moveToFolder(null);

    expect(snack.show).toHaveBeenCalledWith("photos.error.downloadFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("photos.error.deleteFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("photos.error.foldersLoadFailed", "error");
    expect(snack.show).toHaveBeenCalledWith("photos.error.moveFailed", "error");
  });

  it("supports raw actions and favorite toggling", () => {
    const photo = makePhoto({ id: "raw-photo", filename: "raw-photo.nef", originalName: "raw-photo.nef", isFavorite: false });
    api.updatePhoto.and.returnValue(of(makePhoto({ id: "raw-photo", isFavorite: true })));
    createComponent();
    component.filtered = [photo];
    component.openViewerAt(0);

    component.openRawDevelop(photo);
    component.copyRawSettings(photo);
    component.resetRaw(photo);
    component.toggleFavorite(photo);

    expect(component.isRaw(photo)).toBeTrue();
    expect(component.hasRawPreset()).toBeTrue();
    expect(router.navigate).toHaveBeenCalledWith(["/photos", "raw-photo", "raw"]);
    expect(raw.setPreset).toHaveBeenCalledWith(rawSettings);
    expect(raw.resetSettings).toHaveBeenCalledWith("raw-photo");
    expect(photo.isFavorite).toBeTrue();
    expect(component.editFavorite).toBeTrue();
  });

  it("validates and saves photo metadata with legacy fallback", () => {
    jasmine.clock().install();
    const photo = makePhoto({ id: "edit-1" });
    const updated = makePhoto({ id: "edit-1", description: "Saved", locationCity: "Paris", manualKeywords: ["One"] });
    api.updatePhoto.and.returnValues(
      throwError(() => new Error("locationCity is not allowed")),
      of(updated)
    );
    createComponent();
    component.photos = [photo];
    component.filtered = [photo];
    component.editDescription = " Saved ";
    component.editLocationName = " Home ";
    component.editLocationCity = " Paris ";
    component.editLocationCountry = " France ";
    component.editManualKeywords = "One, one; Two";
    component.editLat = "48.8566";
    component.editLng = "2.3522";
    component.editFavorite = true;

    component.savePhotoEdits(photo);

    expect(api.updatePhoto).toHaveBeenCalledTimes(2);
    expect(api.updatePhoto.calls.argsFor(1)[1]).toEqual({
      description: "Saved",
      locationName: "Home",
      locationLat: 48.8566,
      locationLng: 2.3522,
      locationPlaceId: undefined,
      isFavorite: true
    });
    expect(photo.description).toBe("Saved");
    expect(component.editStatus).toBe("photos.status.savedLegacy");
    jasmine.clock().tick(2800);
    expect(component.editStatus).toBe("");
    jasmine.clock().uninstall();
  });

  it("rejects invalid coordinates and reports update errors", () => {
    const photo = makePhoto({ id: "edit-1" });
    api.updatePhoto.and.returnValue(throwError(() => new Error("server rejected")));
    createComponent();

    component.editLat = "48";
    component.editLng = "";
    component.savePhotoEdits(photo);
    expect(component.editStatus).toBe("photos.status.coordsRequired");

    component.editLat = "north";
    component.editLng = "east";
    component.savePhotoEdits(photo);
    expect(component.editStatus).toBe("photos.status.coordsInvalid");

    component.editLat = "";
    component.editLng = "";
    component.savePhotoEdits(photo);
    expect(component.editSaving).toBeFalse();
    expect(component.editStatus).toBe("server rejected");
  });

  it("reads gps and exif data from explicit and embedded locations", () => {
    const embedded = makePhoto({ exif: { gps: { lat: 43.3, lon: 5.4 }, camera: "X100" } });
    const explicit = makePhoto({ locationLat: 44.1, locationLng: 6.2, exif: { gps: { lat: 1, lon: 2 } } });
    createComponent();

    expect(component.getExifValue(embedded, "camera")).toBe("X100");
    expect(component.getGps(embedded)).toBe("43.3000, 5.4000");
    expect(component.getGps(explicit)).toBe("44.1000, 6.2000");
    expect(component.hasGps(makePhoto({ exif: { gps: { lat: "bad", lon: 5 } } }))).toBeFalse();
  });

  it("handles import menus, pickers and drag states", () => {
    const fileInput = { value: "old", click: jasmine.createSpy("fileClick") };
    const folderInput = { value: "old", click: jasmine.createSpy("folderClick") };
    const event = {
      preventDefault: jasmine.createSpy("preventDefault"),
      stopPropagation: jasmine.createSpy("stopPropagation")
    } as unknown as DragEvent;
    createComponent();
    component.fileInput = { nativeElement: fileInput as unknown as HTMLInputElement };
    component.folderInput = { nativeElement: folderInput as unknown as HTMLInputElement };

    component.openImportMenu();
    component.openFilePicker("files");
    component.openImportMenu();
    component.openFilePicker("folder");
    component.onFilesPicked(null);
    component.onDragOver(event);
    component.onDragLeave(event);

    expect(fileInput.value).toBe("");
    expect(folderInput.value).toBe("");
    expect(fileInput.click).toHaveBeenCalled();
    expect(folderInput.click).toHaveBeenCalled();
    expect(component.importMenuOpen).toBeFalse();
    expect(component.dragActive).toBeFalse();
  });

  it("extracts dropped files recursively from webkit entries", async () => {
    const nestedFile = new File(["nested"], "nested.jpg", { type: "image/jpeg" });
    const fileEntry = {
      isFile: true,
      isDirectory: false,
      file: (callback: (file: File) => void) => callback(nestedFile)
    };
    const reader = {
      calls: 0,
      readEntries(callback: (entries: unknown[]) => void) {
        this.calls += 1;
        callback(this.calls === 1 ? [fileEntry] : []);
      }
    };
    const directoryEntry = {
      isFile: false,
      isDirectory: true,
      createReader: () => reader
    };
    const dt = {
      items: [{ webkitGetAsEntry: () => directoryEntry }],
      files: []
    };
    createComponent();

    const files = await (component as unknown as {
      extractFilesFromDataTransfer: (dt: DataTransfer | null) => Promise<File[]>;
    }).extractFilesFromDataTransfer(dt as unknown as DataTransfer);

    expect(files).toEqual([nestedFile]);
    expect(await (component as unknown as {
      extractFilesFromDataTransfer: (dt: DataTransfer | null) => Promise<File[]>;
    }).extractFilesFromDataTransfer(null)).toEqual([]);
  });

  it("covers thumbnail and file cache, retry windows and pruning", () => {
    const kept = makePhoto({ id: "kept" });
    const stale = makePhoto({ id: "stale" });
    createComponent();
    const internals = component as unknown as {
      thumbUrls: Map<string, string>;
      fileUrls: Map<string, string>;
      thumbLoading: Set<string>;
      fileLoading: Set<string>;
      thumbFailed: Set<string>;
      fileFailed: Set<string>;
      thumbRetryAfter: Map<string, number>;
      fileRetryAfter: Map<string, number>;
      pruneUrls: (validIds: Set<string>) => void;
    };
    internals.thumbUrls.set("kept", "blob:thumb-kept");
    internals.fileUrls.set("kept", "blob:file-kept");
    internals.thumbUrls.set("stale", "blob:thumb-stale");
    internals.fileUrls.set("stale", "blob:file-stale");
    internals.thumbLoading.add("loading-thumb");
    internals.fileLoading.add("loading-file");
    internals.thumbFailed.add("stale");
    internals.fileFailed.add("stale");
    internals.thumbRetryAfter.set("retry-thumb", Date.now() + 1000);
    internals.fileRetryAfter.set("retry-file", Date.now() + 1000);

    expect(component.thumbUrlFor(kept)).toBe("blob:thumb-kept");
    expect(component.thumbUrlFor(makePhoto({ id: "loading-thumb" }))).toBe("");
    expect(component.thumbUrlFor(makePhoto({ id: "retry-thumb" }))).toBe("");
    expect(component.fileUrlFor(kept)).toBe("blob:file-kept");
    expect(component.fileUrlFor(makePhoto({ id: "loading-file" }))).toBe("");
    expect(component.fileUrlFor(makePhoto({ id: "retry-file" }))).toBe("");

    internals.pruneUrls(new Set(["kept"]));

    expect(internals.thumbUrls.has("stale")).toBeFalse();
    expect(internals.fileUrls.has("stale")).toBeFalse();
    expect(internals.thumbFailed.has("stale")).toBeFalse();
    expect(internals.fileFailed.has("stale")).toBeFalse();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:thumb-stale");
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:file-stale");
  });

  it("retries failed media after the retry delay", () => {
    jasmine.clock().install();
    try {
      const photo = makePhoto({ id: "retry" });
      api.getPhotoThumbnail.and.returnValue(throwError(() => new Error("thumb failed")));
      api.getPhotoFile.and.returnValue(throwError(() => new Error("file failed")));
      createComponent();
      component.photos = [photo];

      component.thumbUrlFor(photo);
      component.fileUrlFor(photo);
      expect((component as unknown as { thumbFailed: Set<string> }).thumbFailed.has("retry")).toBeTrue();
      expect((component as unknown as { fileFailed: Set<string> }).fileFailed.has("retry")).toBeTrue();

      api.getPhotoThumbnail.and.returnValue(of(new Blob(["thumb"], { type: "image/jpeg" })));
      api.getPhotoFile.and.returnValue(of(new Blob(["file"], { type: "image/jpeg" })));
      jasmine.clock().tick(7000);

      expect((component as unknown as { thumbFailed: Set<string> }).thumbFailed.has("retry")).toBeFalse();
      expect(api.getPhotoThumbnail).toHaveBeenCalledTimes(2);
      expect(api.getPhotoFile).toHaveBeenCalledTimes(2);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it("covers viewer image load, orientation and fit recomputation", () => {
    const portrait = makePhoto({ id: "portrait", width: 100, height: 250 });
    const square = makePhoto({ id: "square", width: 200, height: 200 });
    createComponent();
    component.filtered = [portrait, square];
    component.openViewerAt(0);
    component.viewerCanvas = {
      nativeElement: {
        getBoundingClientRect: () => ({ width: 500, height: 300 })
      } as HTMLDivElement
    };
    spyOn(window, "getComputedStyle").and.returnValue({
      paddingLeft: "10px",
      paddingRight: "10px",
      paddingTop: "5px",
      paddingBottom: "5px"
    } as CSSStyleDeclaration);

    component.onViewerImageLoad({ target: { naturalWidth: 100, naturalHeight: 250 } } as unknown as Event);
    (component as unknown as { recomputeViewerFitScale: () => void }).recomputeViewerFitScale();
    expect(component.isViewerPortrait()).toBeTrue();
    expect((component as unknown as { viewerRenderSize: { width: number; height: number } | null }).viewerRenderSize).toEqual({ width: 115, height: 290 });

    component.openViewerAt(1);
    expect(component.isViewerSquare()).toBeTrue();
    component.onViewerImageLoad({ target: { naturalWidth: 0, naturalHeight: 0 } } as unknown as Event);
    component.closeViewer();
    component.onWindowResize();
    expect(component.viewerOpen).toBeFalse();
  });

  it("initializes and refreshes the map with grouped locations", () => {
    const marker = {
      on: jasmine.createSpy("on"),
      addTo: jasmine.createSpy("addTo").and.returnValue(undefined),
      remove: jasmine.createSpy("remove")
    };
    const map = {
      fitBounds: jasmine.createSpy("fitBounds"),
      invalidateSize: jasmine.createSpy("invalidateSize"),
      remove: jasmine.createSpy("remove")
    };
    const bounds = { pad: jasmine.createSpy("pad").and.returnValue("padded") };
    spyOn(L, "map").and.returnValue(map as unknown as L.Map);
    spyOn(L, "tileLayer").and.returnValue({ addTo: jasmine.createSpy("addTo") } as unknown as L.TileLayer);
    spyOn(L, "marker").and.returnValue(marker as unknown as L.Marker);
    spyOn(L, "latLngBounds").and.returnValue(bounds as unknown as L.LatLngBounds);
    createComponent();
    component.photos = [
      makePhoto({ id: "one", locationLat: 48.8566, locationLng: 2.3522 }),
      makePhoto({ id: "two", exif: { gps: { lat: 48.85661, lon: 2.35221 } } }),
      makePhoto({ id: "nogeo" })
    ];
    component.mapEl = { nativeElement: document.createElement("div") };

    component.initMap();
    expect(component.hasGeoPhotos()).toBeTrue();
    expect(marker.on).toHaveBeenCalledWith("click", jasmine.any(Function));
    expect(map.fitBounds).toHaveBeenCalledWith("padded");

    const group = (component as unknown as { mapGroups: Array<{ items: PhotoDto[] }> }).mapGroups[0];
    component.openMapDrawer(group as never);
    expect(component.mapDrawerPhotos.length).toBe(2);
    component.closeMapDrawer();
    component.refreshMap();
    component.ngOnDestroy();
    expect(marker.remove).toHaveBeenCalled();
    expect(map.remove).toHaveBeenCalled();
  });

  it("uses current location, clears location and handles geolocation failures", () => {
    const original = Object.getOwnPropertyDescriptor(Navigator.prototype, "geolocation");
    const successGeo = {
      getCurrentPosition: (success: PositionCallback) =>
        success({ coords: { latitude: 45.1234567, longitude: 6.7654321 } } as GeolocationPosition)
    };
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: successGeo });
    createComponent();

    component.useCurrentLocation();
    expect(component.editLat).toBe("45.123457");
    expect(component.editLng).toBe("6.765432");
    expect(component.editLocationName).toBe("photos.location.current");

    component.clearLocation();
    expect(component.editLat).toBe("");
    expect(component.editLocationName).toBe("");

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (_success: PositionCallback, error: PositionErrorCallback) => error({} as GeolocationPositionError) }
    });
    component.useCurrentLocation();
    expect(component.editStatus).toBe("photos.status.geoDenied");

    Object.defineProperty(navigator, "geolocation", { configurable: true, value: undefined });
    component.useCurrentLocation();
    expect(component.editStatus).toBe("photos.status.geoUnavailable");

    if (original) Object.defineProperty(Navigator.prototype, "geolocation", original);
  });

  it("covers update success, toggle favorite errors and helper fallbacks", () => {
    jasmine.clock().install();
    try {
      const photo = makePhoto({ id: "edit-2", exif: { camera: null }, locationLat: undefined, locationLng: undefined });
      api.updatePhoto.and.returnValues(
        of(makePhoto({ id: "edit-2", description: "Saved direct", isFavorite: true })),
        throwError(() => new Error(""))
      );
      createComponent();
      component.editDescription = "Saved direct";
      component.editManualKeywords = Array.from({ length: 35 }, (_, index) => `tag-${index}`).join(",");

      component.savePhotoEdits(photo);
      expect(component.editStatus).toBe("photos.status.saved");
      expect((api.updatePhoto.calls.mostRecent().args[1].manualKeywords || []).length).toBe(30);
      jasmine.clock().tick(2800);
      expect(component.editStatus).toBe("");

      component.toggleFavorite(photo);
      expect(snack.show).toHaveBeenCalledWith("photos.error.updateFailed", "error");
      expect(component.getExifValue(photo, "camera")).toBe("");
      expect(component.rawBadge(makePhoto({ filename: "x.cr2", originalName: "x.cr2" }))).toBeTrue();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it("infers viewer mime types and prepares only decodable blobs", async () => {
    createComponent();
    const internals = component as unknown as {
      inferViewerMimeType: (photoId: string, blobType: string) => string | null;
      prepareViewerBlob: (photoId: string, blob: Blob) => Promise<Blob | null>;
      canDecodeImageBlob: jasmine.Spy;
    };
    component.photos = [
      makePhoto({ id: "jpeg", filename: "a.jpg", originalName: "a.jpg", mimeType: "" }),
      makePhoto({ id: "png", filename: "a.png", originalName: "a.png", mimeType: "" }),
      makePhoto({ id: "webp", filename: "a.webp", originalName: "a.webp", mimeType: "" }),
      makePhoto({ id: "gif", filename: "a.gif", originalName: "a.gif", mimeType: "" }),
      makePhoto({ id: "bmp", filename: "a.bmp", originalName: "a.bmp", mimeType: "" }),
      makePhoto({ id: "tiff", filename: "a.tiff", originalName: "a.tiff", mimeType: "" }),
      makePhoto({ id: "avif", filename: "a.avif", originalName: "a.avif", mimeType: "" }),
      makePhoto({ id: "heic", filename: "a.heic", originalName: "a.heic", mimeType: "" }),
      makePhoto({ id: "declared", filename: "a.bin", originalName: "a.bin", mimeType: "image/png" }),
      makePhoto({ id: "unknown", filename: "a.bin", originalName: "a.bin", mimeType: "" })
    ];

    expect(internals.inferViewerMimeType("jpeg", "")).toBe("image/jpeg");
    expect(internals.inferViewerMimeType("png", "")).toBe("image/png");
    expect(internals.inferViewerMimeType("webp", "")).toBe("image/webp");
    expect(internals.inferViewerMimeType("gif", "")).toBe("image/gif");
    expect(internals.inferViewerMimeType("bmp", "")).toBe("image/bmp");
    expect(internals.inferViewerMimeType("tiff", "")).toBe("image/tiff");
    expect(internals.inferViewerMimeType("avif", "")).toBe("image/avif");
    expect(internals.inferViewerMimeType("heic", "")).toBe("image/heic");
    expect(internals.inferViewerMimeType("declared", "")).toBe("image/png");
    expect(internals.inferViewerMimeType("unknown", "image/jpeg")).toBeNull();
    expect(internals.inferViewerMimeType("unknown", "")).toBeNull();

    internals.canDecodeImageBlob.and.resolveTo(false);
    expect(await internals.prepareViewerBlob("jpeg", new Blob(["x"], { type: "" }))).toBeNull();
    expect(await internals.prepareViewerBlob("jpeg", new Blob([]))).toBeNull();
  });

  it("handles raw file fallback and undecodable regular files", async () => {
    const rawPhoto = makePhoto({ id: "raw-file", filename: "raw-file.dng", originalName: "raw-file.dng", mimeType: "image/x-adobe-dng" });
    const regular = makePhoto({ id: "regular-file" });
    api.getPhotoFile.and.returnValue(throwError(() => new Error("file failed")));
    raw.renderPreview.and.returnValue(throwError(() => new Error("raw failed")));
    api.getPhotoThumbnail.and.returnValue(of(new Blob(["thumb"], { type: "image/jpeg" })));
    createComponent();
    const internals = component as unknown as {
      fileUrls: Map<string, string>;
      fileFailed: Set<string>;
      handleFileLoaded: (photoId: string, blob: Blob) => void;
      canDecodeImageBlob: jasmine.Spy;
    };
    component.photos = [rawPhoto, regular];

    component.fileUrlFor(rawPhoto);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(api.getPhotoThumbnail).toHaveBeenCalledWith("raw-file");
    expect(internals.fileUrls.get("raw-file")).toBe("blob:test-1");

    internals.canDecodeImageBlob.and.resolveTo(false);
    internals.handleFileLoaded("regular-file", new Blob(["bad"], { type: "image/jpeg" }));
    await Promise.resolve();
    await Promise.resolve();
    expect(internals.fileFailed.has("regular-file")).toBeTrue();

    internals.handleFileLoaded("regular-file", new Blob([]));
    expect(internals.fileFailed.has("regular-file")).toBeTrue();
  });

  it("covers date, selection, storage and volume branch fallbacks", () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const noDate = makePhoto({ id: "no-date", takenAt: undefined, createdAt: undefined });
    const ftp = makePhoto({ id: "ftp", storageType: "ftp", diskId: "ftp-1", diskLabel: "FTP" });
    const local = makePhoto({ id: "local", storageType: "local", diskId: "local-1", diskLabel: "Local" });
    createComponent();

    component.photos = [ftp, local];
    component.filtered = [ftp, local];
    component.buildDiskGroups();
    component.toggleDiskGroup({ key: "ftp-1:ftp", label: "FTP", items: [] });
    component.toggleDiskGroup({ key: "ftp-1:ftp", label: "FTP", items: [] });
    component.toggleSelectionMode();
    component.toggleSelect("ftp");
    component.toggleSelect("ftp");
    component.toggleSelectionMode();
    component.onViewModeChange({ target: { value: "ignored" } } as unknown as Event);
    component.onVolumeChange({ target: { value: "" } } as unknown as Event);

    expect(component.photoDate(noDate)).toBeNull();
    expect(component.dateLabel(today)).toBe("photos.date.today");
    expect(component.dateLabel(yesterday)).toBe("photos.date.yesterday");
    expect(component.format(today)).toContain(String(today.getFullYear()));
    expect(component.diskGroups.map((group) => group.label)).toEqual(["FTP", "Local"]);
    expect(component.isDiskExpanded({ key: "ftp-1:ftp", label: "FTP", items: [] })).toBeFalse();
    expect(component.storageTypeLabel("ftp")).toBe("photos.storage.ftp");
    expect(component.storageTypeLabel("local")).toBe("photos.storage.local");
    expect(component.selectedVolumeId).toBeNull();
    expect(localStorage.getItem("photosVolume")).toBeNull();
  });

  it("covers volume restore fallbacks, scan guard and empty upload guard", () => {
    localStorage.setItem("photosVolume", "volume-2");
    api.listDriveVolumes.and.returnValue(
      of({
        items: [
          { id: "volume-1", label: "One", isDefault: false, storageType: "nas" },
          { id: "volume-2", label: "Two", isDefault: false, storageType: "local" }
        ]
      })
    );
    createComponent();
    const internals = component as unknown as {
      loadVolumes: () => void;
      restoreVolumeSelection: () => void;
      uploadFiles: (files: File[]) => void;
    };

    internals.loadVolumes();
    component.scanLoading = true;
    component.runScan();
    internals.uploadFiles([]);
    component.volumes = [];
    component.selectedVolumeId = "kept";
    internals.restoreVolumeSelection();

    expect(component.selectedVolumeId).toBe("kept");
    expect(api.scanPhotos).not.toHaveBeenCalled();
    expect(api.uploadPhotos).not.toHaveBeenCalled();

    component.scanLoading = false;
    component.volumes = [{ id: "volume-3", label: "Three", isDefault: false, storageType: "ftp" }];
    internals.restoreVolumeSelection();
    expect(component.selectedVolumeId).toBe("kept");
  });

  it("covers viewer guard branches and map tab initialization", () => {
    jasmine.clock().install();
    try {
      const photo = makePhoto({ id: "photo-1", width: 300, height: 100 });
      createComponent();
      spyOn(component, "initMap").and.stub();

      component.onDocumentMouseMove(new MouseEvent("mousemove", { clientX: 2, clientY: 3 }));
      component.onKeyDown(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
      component.prevPhoto();
      component.nextPhoto();
      component.openViewerAt(-1);
      component.openViewerFromMap(photo);
      component.openViewerById("missing");
      component.setTab("map");
      component.ngAfterViewInit();
      jasmine.clock().tick(0);

      expect(component.activePhoto).toBeNull();
      expect(component.viewerOpen).toBeFalse();
      expect(component.initMap).toHaveBeenCalledTimes(2);

      component.filtered = [photo];
      component.openViewerAt(0);
      component.onKeyDown(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
      expect(component.viewerIndex).toBe(0);
      component.onKeyDown(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      expect(component.viewerIndex).toBe(0);
      component.startPan(new MouseEvent("mousedown", { clientX: 1, clientY: 1 }));
      expect(component.viewerDragging).toBeFalse();
      component.onViewerDoubleClick();
      expect(component.viewerZoom).toBe(2);
      component.onViewerDoubleClick();
      expect(component.viewerZoom).toBe(1);
      component.rotateLeft();
      component.resetRotation();
      expect(component.viewerRotation).toBe(0);
      expect(component.isViewerLandscape()).toBeTrue();
      component.onViewerImageLoad({ target: null } as unknown as Event);
      component.closeViewer();
      component.onViewerImageError();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it("covers share and move empty/fallback branches", () => {
    const filenameOnly = makePhoto({ id: "filename-only", originalName: "", filename: "fallback.jpg" });
    const idOnly = makePhoto({ id: "id-only", originalName: "", filename: "" });
    createComponent();
    component.photos = [filenameOnly, idOnly];
    spyOn(component, "loadPhotos").and.stub();

    component.openShare([]);
    expect(component.sharePanelOpen).toBeFalse();

    component.openShare(["filename-only"]);
    expect(component.shareTargetName).toBe("fallback.jpg");
    component.openShare(["id-only"]);
    expect(component.shareTargetName).toBe("id-only");
    component.openShare(["missing"]);
    expect(component.shareTargetName).toBe("");

    component.pendingMoveIds = ["missing"];
    component.moveToFolder("folder-1");

    expect(api.moveFile).not.toHaveBeenCalled();
    expect(component.moveDialogOpen).toBeFalse();
  });

  it("covers map and viewer fit guard branches", () => {
    const map = {
      fitBounds: jasmine.createSpy("fitBounds"),
      invalidateSize: jasmine.createSpy("invalidateSize"),
      remove: jasmine.createSpy("remove")
    };
    spyOn(L, "map").and.returnValue(map as unknown as L.Map);
    spyOn(L, "tileLayer").and.returnValue({ addTo: jasmine.createSpy("addTo") } as unknown as L.TileLayer);
    spyOn(L, "marker").and.returnValue({ on: jasmine.createSpy("on"), addTo: jasmine.createSpy("addTo") } as unknown as L.Marker);
    createComponent();
    const internals = component as unknown as {
      recomputeViewerFitScale: () => void;
      viewerRenderSize: { width: number; height: number } | null;
    };

    component.refreshMap();
    component.initMap();
    component.mapEl = { nativeElement: document.createElement("div") };
    component.initMap();
    component.initMap();
    component.refreshMap();
    expect(map.fitBounds).not.toHaveBeenCalled();

    const emptyCanvas = document.createElement("div");
    spyOn(emptyCanvas, "getBoundingClientRect").and.returnValue({ width: 0, height: 0 } as DOMRect);
    component.viewerCanvas = { nativeElement: emptyCanvas };
    component.filtered = [makePhoto({ id: "bad-dims", width: 0, height: 0 })];
    component.openViewerAt(0);
    internals.recomputeViewerFitScale();
    expect(internals.viewerRenderSize).toBeNull();

    const paddedCanvas = document.createElement("div");
    spyOn(paddedCanvas, "getBoundingClientRect").and.returnValue({ width: 100, height: 100 } as DOMRect);
    component.viewerCanvas = { nativeElement: paddedCanvas };
    spyOn(window, "getComputedStyle").and.returnValue({
      paddingLeft: "200px",
      paddingRight: "200px",
      paddingTop: "200px",
      paddingBottom: "200px"
    } as CSSStyleDeclaration);
    component.filtered = [makePhoto({ id: "fit", width: 100, height: 200 })];
    component.openViewerAt(0);
    component.rotateRight();
    internals.recomputeViewerFitScale();
    expect(internals.viewerRenderSize).toBeNull();
  });

  it("covers media cache replacement and retry guard branches", async () => {
    jasmine.clock().install();
    try {
      const photo = makePhoto({ id: "retry-guard" });
      createComponent();
      const internals = component as unknown as {
        thumbUrls: Map<string, string>;
        fileUrls: Map<string, string>;
        thumbLoading: Set<string>;
        fileLoading: Set<string>;
        thumbRetryTimers: Map<string, number>;
        fileRetryTimers: Map<string, number>;
        handleThumbLoaded: (photoId: string, blob: Blob) => void;
        handleFileLoaded: (photoId: string, blob: Blob) => void;
        scheduleThumbRetry: (id: string) => void;
        scheduleFileRetry: (id: string) => void;
        clearThumbRetryTimer: (id: string) => void;
        clearFileRetryTimer: (id: string) => void;
      };

      internals.thumbUrls.set("replace", "blob:old-thumb");
      internals.fileUrls.set("replace", "blob:old-file");
      internals.handleThumbLoaded("replace", new Blob(["thumb"], { type: "image/jpeg" }));
      internals.handleFileLoaded("replace", new Blob(["file"], { type: "image/jpeg" }));
      await Promise.resolve();
      await Promise.resolve();

      internals.scheduleThumbRetry("missing");
      internals.scheduleThumbRetry("missing");
      internals.scheduleFileRetry("missing");
      internals.scheduleFileRetry("missing");
      expect(internals.thumbRetryTimers.size).toBe(1);
      expect(internals.fileRetryTimers.size).toBe(1);
      jasmine.clock().tick(7000);
      expect(internals.thumbRetryTimers.size).toBe(0);
      expect(internals.fileRetryTimers.size).toBe(0);

      component.photos = [photo];
      internals.thumbUrls.set("retry-guard", "blob:thumb");
      internals.fileLoading.add("retry-guard");
      internals.scheduleThumbRetry("retry-guard");
      internals.scheduleFileRetry("retry-guard");
      jasmine.clock().tick(7000);

      expect(api.getPhotoThumbnail).not.toHaveBeenCalledWith("retry-guard");
      expect(api.getPhotoFile).not.toHaveBeenCalledWith("retry-guard");
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:old-thumb");
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:old-file");
      internals.clearThumbRetryTimer("absent");
      internals.clearFileRetryTimer("absent");
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it("covers remaining storage, grouping and volume fallback branches", () => {
    const sameDiskA = makePhoto({ id: "same-a", diskId: "disk-1", diskLabel: "NAS", storageType: "nas", width: 0, height: 0 });
    const sameDiskB = makePhoto({ id: "same-b", diskId: "disk-1", diskLabel: "NAS", storageType: "nas" });
    api.listDriveVolumes.and.returnValue(throwError(() => new Error("volumes")));
    createComponent();
    const internals = component as unknown as { loadVolumes: () => void };

    component.photos = [sameDiskA, sameDiskB];
    component.filtered = [sameDiskA, sameDiskB];
    component.buildGroups();
    component.buildDiskGroups();
    internals.loadVolumes();

    expect(component.groups[0].items).toEqual([sameDiskA, sameDiskB]);
    expect(component.diskGroups.length).toBe(1);
    expect(component.diskGroups[0].items).toEqual([sameDiskA, sameDiskB]);
    expect(component.tileAspectRatio(sameDiskA)).toBe("1 / 1");
    expect(component.storageBadge(makePhoto({ storageType: undefined }))).toBe("photos.badge.drive");
    expect(component.storageTypeLabel("other" as never)).toBe("photos.storage.unknown");
    expect(component.volumes).toEqual([]);
    expect(component.selectedVolumeId).toBeNull();
  });

  it("covers remaining viewer event and style branches", () => {
    const photo = makePhoto({ id: "clickable", width: 0, height: 0 });
    createComponent();
    const internals = component as unknown as {
      scheduleViewerFitRecompute: () => void;
      recomputeViewerFitScale: () => void;
      viewerRenderSize: { width: number; height: number } | null;
    };
    spyOn(internals, "scheduleViewerFitRecompute").and.stub();
    component.filtered = [photo];

    component.onTileClick(photo, new MouseEvent("click"));
    component.viewerDragging = true;
    component.onDocumentMouseUp();
    component.viewerOpen = true;
    component.onWindowResize();
    component.viewerZoom = 2;
    component.zoomOut();
    component.viewerDragging = true;
    component.setZoom(1);
    component.viewerCanvas = {
      nativeElement: {
        getBoundingClientRect: () => ({ width: 300, height: 200 })
      } as HTMLDivElement
    };
    internals.recomputeViewerFitScale();

    expect(component.viewerOpen).toBeTrue();
    expect(component.viewerDragging).toBeFalse();
    expect(internals.scheduleViewerFitRecompute).toHaveBeenCalled();
    expect(component.viewerZoom).toBe(1);
    expect(component.viewerImageStyle()).toEqual(component.viewerTransform());
    expect(internals.viewerRenderSize).toBeNull();
  });

  it("handles raw viewer fallback failures and failed legacy metadata retry", () => {
    const rawPhoto = makePhoto({ id: "raw-broken", filename: "raw-broken.dng", originalName: "raw-broken.dng", mimeType: "image/x-adobe-dng" });
    const editPhoto = makePhoto({ id: "legacy-fail" });
    raw.renderPreview.and.returnValue(throwError(() => new Error("raw failed")));
    api.getPhotoThumbnail.and.returnValue(throwError(() => new Error("thumb failed")));
    api.updatePhoto.and.returnValues(
      throwError(() => new Error("manualKeywords rejected")),
      throwError(() => new Error("legacy rejected"))
    );
    createComponent();
    const internals = component as unknown as { fileFailed: Set<string> };
    component.photos = [rawPhoto, editPhoto];
    component.filtered = [rawPhoto];

    component.openViewerAt(0);
    component.onViewerImageError();
    component.editManualKeywords = "tag";
    component.savePhotoEdits(editPhoto);

    expect(raw.renderPreview).toHaveBeenCalledWith("raw-broken");
    expect(api.getPhotoThumbnail).toHaveBeenCalledWith("raw-broken");
    expect(internals.fileFailed.has("raw-broken")).toBeTrue();
    expect(api.updatePhoto).toHaveBeenCalledTimes(2);
    expect(component.editSaving).toBeFalse();
    expect(component.editStatus).toBe("legacy rejected");
  });

  it("covers remaining media success, scan reload and generic decode fallbacks", async () => {
    jasmine.clock().install();
    try {
      const rawPhoto = makePhoto({ id: "raw-ok", filename: "raw-ok.dng", originalName: "raw-ok.dng", mimeType: "image/x-adobe-dng" });
      const rawFallback = makePhoto({ id: "raw-fallback", filename: "raw-fallback.dng", originalName: "raw-fallback.dng", mimeType: "image/x-adobe-dng" });
      const editPhoto = makePhoto({ id: "edit-generic", locationLat: 48.85, locationLng: 2.35 });
      createComponent();
      const internals = component as unknown as {
        canDecodeImageBlob: jasmine.Spy;
        fileUrls: Map<string, string>;
        thumbRetryTimers: Map<string, number>;
        clearThumbRetryTimer: (id: string) => void;
        inferViewerMimeType: (photoId: string, blobType: string) => string | null;
      };
      internals.canDecodeImageBlob.and.resolveTo(true);
      component.photos = [rawPhoto, rawFallback, editPhoto];
      component.filtered = [rawPhoto, rawFallback, editPhoto];
      spyOn(component, "loadPhotos").and.stub();

      api.scanPhotos.and.returnValue(of({ scanned: 2, added: 1, skipped: 0, volumeCount: 1, durationMs: 1 }));
      component.runScan();
      expect(component.loadPhotos).toHaveBeenCalled();

      raw.renderPreview.and.returnValue(of(new Blob(["raw"], { type: "image/jpeg" })));
      component.openViewerAt(0);
      component.onViewerImageError();
      await Promise.resolve();
      await Promise.resolve();
      expect(internals.fileUrls.has("raw-ok")).toBeTrue();

      raw.renderPreview.and.returnValue(throwError(() => new Error("raw failed")));
      api.getPhotoThumbnail.and.returnValue(of(new Blob(["thumb"], { type: "image/jpeg" })));
      component.openViewerAt(1);
      component.onViewerImageError();
      await Promise.resolve();
      await Promise.resolve();
      expect(internals.fileUrls.has("raw-fallback")).toBeTrue();

      api.updatePhoto.and.returnValue(throwError(() => new Error("")));
      component.editLat = "";
      component.editLng = "";
      component.savePhotoEdits(editPhoto);
      expect(component.editStatus).toBe("photos.error.updateFailed");

      expect(component.getGps(makePhoto({ exif: { gps: "bad" } }))).toBe("");
      expect(internals.inferViewerMimeType("missing", "")).toBeNull();
      expect(internals.inferViewerMimeType("missing", "text/plain")).toBeNull();
      internals.canDecodeImageBlob.and.callThrough();
      expect(await internals.canDecodeImageBlob(new Blob([]))).toBeFalse();

      internals.thumbRetryTimers.set("scheduled", window.setTimeout(() => undefined, 7000));
      internals.clearThumbRetryTimer("scheduled");
      expect(internals.thumbRetryTimers.has("scheduled")).toBeFalse();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it("covers remaining list, viewer, map and move fallback branches", () => {
    const photoById = makePhoto({ id: "query-by-id", fileId: undefined, locationLat: 12.34, locationLng: 56.78 });
    const marker = {
      on: jasmine.createSpy("on"),
      addTo: jasmine.createSpy("addTo").and.returnValue(undefined),
      remove: jasmine.createSpy("remove")
    };
    const map = {
      fitBounds: jasmine.createSpy("fitBounds"),
      invalidateSize: jasmine.createSpy("invalidateSize"),
      remove: jasmine.createSpy("remove")
    };
    spyOn(L, "map").and.returnValue(map as unknown as L.Map);
    spyOn(L, "tileLayer").and.returnValue({ addTo: jasmine.createSpy("addTo") } as unknown as L.TileLayer);
    spyOn(L, "marker").and.returnValue(marker as unknown as L.Marker);
    spyOn(L, "latLngBounds").and.returnValue({ pad: () => "padded" } as unknown as L.LatLngBounds);
    api.getTimeline.and.returnValue(of({} as unknown as { items: PhotoDto[] }));
    api.listDriveVolumes.and.returnValue(of({} as unknown as { items: StorageVolumeDto[] }));
    api.listFolders.and.returnValue(of({} as unknown as PaginatedResponseDto<FileItemDto>));
    createComponent();
    const internals = component as unknown as {
      loadVolumes: () => void;
      getViewerOrientation: () => "portrait" | "landscape" | "square";
      extractFilesFromDataTransfer: (dt: DataTransfer | null) => Promise<File[]>;
      walkEntry: (entry: FileSystemEntry | null, files: File[]) => Promise<void>;
    };

    component.loadPhotos();
    internals.loadVolumes();
    expect(component.photos).toEqual([]);
    expect(component.volumes).toEqual([]);
    expect(component.selectedVolumeId).toBeNull();

    component.ngOnInit();
    component.photos = [photoById];
    component.filtered = [photoById];
    queryParams$.next({ fileId: "query-by-id" });
    expect(component.viewerOpen).toBeTrue();
    expect(component.editLat).toBe("12.34");
    expect(component.editLng).toBe("56.78");

    component.openViewerFromMap(photoById);
    component.openViewerById("query-by-id");
    expect(component.viewerIndex).toBe(0);

    component.mapEl = { nativeElement: document.createElement("div") };
    component.initMap();
    const clickHandler = marker.on.calls.mostRecent().args[1] as () => void;
    clickHandler();
    expect(component.mapDrawerOpen).toBeTrue();

    component.openMoveDialog(["query-by-id"]);
    expect(component.moveFolders).toEqual([]);

    component.filtered = [];
    expect(internals.getViewerOrientation()).toBe("landscape");
    component.filtered = [makePhoto({ id: "no-dimensions", width: 0, height: 0 })];
    component.viewerIndex = 0;
    expect(internals.getViewerOrientation()).toBe("landscape");

    component.toggleScan({ target: null } as unknown as Event);
    expect(component.scanEnabled).toBeFalse();

    return internals.extractFilesFromDataTransfer({} as DataTransfer).then(async (files) => {
      expect(files).toEqual([]);
      const walked: File[] = [];
      await internals.walkEntry(null, walked);
      expect(walked).toEqual([]);
    });
  });

  it("covers remaining decode, media failure and destroy cleanup branches", async () => {
    const originalCreateImageBitmap = globalThis.createImageBitmap;
    const originalImage = window.Image;
    const originalClearTimeout = window.clearTimeout;
    try {
      createComponent();
      const internals = component as unknown as {
        canDecodeImageBlob: jasmine.Spy;
        prepareViewerBlob: jasmine.Spy;
        inferViewerMimeType: (photoId: string, blobType: string) => string | null;
        handleFileLoaded: (photoId: string, blob: Blob) => void;
        thumbRetryTimers: Map<string, number>;
        fileRetryTimers: Map<string, number>;
        thumbUrls: Map<string, string>;
        fileUrls: Map<string, string>;
        thumbLoading: Set<string>;
        ensureThumbnail: (photo: PhotoDto) => void;
      };
      internals.canDecodeImageBlob.and.callThrough();
      component.photos = [makePhoto({ id: "tif", filename: "scan.tif", originalName: "scan.tif", mimeType: "" })];
      expect(internals.inferViewerMimeType("tif", "")).toBe("image/tiff");

      const bitmap = { width: 2, height: 3, close: jasmine.createSpy("close") };
      globalThis.createImageBitmap = jasmine.createSpy("createImageBitmap").and.resolveTo(bitmap as unknown as ImageBitmap);
      expect(await internals.canDecodeImageBlob(new Blob(["ok"], { type: "image/jpeg" }))).toBeTrue();
      expect(bitmap.close).toHaveBeenCalled();

      globalThis.createImageBitmap = jasmine.createSpy("createImageBitmap").and.rejectWith(new Error("decode failed"));
      class FakeImage {
        naturalWidth = 4;
        naturalHeight = 5;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          this.onload?.();
        }
      }
      window.Image = FakeImage as unknown as new () => HTMLImageElement;
      expect(await internals.canDecodeImageBlob(new Blob(["fallback"], { type: "image/jpeg" }))).toBeTrue();

      class FailingImage {
        naturalWidth = 0;
        naturalHeight = 0;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) {
          this.onerror?.();
        }
      }
      window.Image = FailingImage as unknown as new () => HTMLImageElement;
      expect(await internals.canDecodeImageBlob(new Blob(["fallback"], { type: "image/jpeg" }))).toBeFalse();

      spyOn(component as unknown as { prepareViewerBlob: (photoId: string, blob: Blob) => Promise<Blob | null> }, "prepareViewerBlob")
        .and.returnValue(Promise.reject(new Error("prepare failed")));
      internals.handleFileLoaded("prepare-error", new Blob(["file"], { type: "image/jpeg" }));
      await Promise.resolve();
      await Promise.resolve();
      expect((component as unknown as { fileFailed: Set<string> }).fileFailed.has("prepare-error")).toBeTrue();

      component.photos = [makePhoto({ id: "thumb-error" })];
      internals.thumbLoading.add("thumb-error");
      internals.ensureThumbnail(component.photos[0]);
      expect(api.getPhotoThumbnail).not.toHaveBeenCalledWith("thumb-error");
      internals.thumbLoading.delete("thumb-error");
      api.getPhotoThumbnail.and.returnValue(throwError(() => new Error("thumb failed")));
      internals.ensureThumbnail(component.photos[0]);
      expect((component as unknown as { thumbFailed: Set<string> }).thumbFailed.has("thumb-error")).toBeTrue();

      internals.thumbRetryTimers.forEach((timer) => originalClearTimeout(timer));
      internals.fileRetryTimers.forEach((timer) => originalClearTimeout(timer));
      internals.thumbRetryTimers.clear();
      internals.fileRetryTimers.clear();
      const cleared: number[] = [];
      window.clearTimeout = ((timer?: number) => {
        if (typeof timer === "number") cleared.push(timer);
      }) as typeof window.clearTimeout;
      internals.thumbUrls.set("destroy-thumb", "blob:destroy-thumb");
      internals.fileUrls.set("destroy-file", "blob:destroy-file");
      internals.thumbRetryTimers.set("thumb-timer", 123);
      internals.fileRetryTimers.set("file-timer", 456);
      component.ngOnDestroy();
      expect(cleared).toEqual([123, 456]);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:destroy-thumb");
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:destroy-file");
    } finally {
      globalThis.createImageBitmap = originalCreateImageBitmap;
      window.Image = originalImage;
      window.clearTimeout = originalClearTimeout;
    }
  });
});
