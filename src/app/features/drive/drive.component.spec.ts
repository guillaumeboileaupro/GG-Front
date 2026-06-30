/// <reference types="jasmine" />
import { HttpEventType } from "@angular/common/http";
import { of, Subject, throwError } from "rxjs";
import { DriveComponent } from "./drive.component";
import { ApiService } from "../../core/api/api.service";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { DialogService } from "../../core/ui/dialog.service";
import { ActivatedRoute, Router } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";
import { DriveFileDto } from "personal-cloud-shared";
import { StorageVolumeUsageDto } from "../../core/api/api.service";

describe("DriveComponent", () => {
  let api: jasmine.SpyObj<ApiService>;
  let snack: jasmine.SpyObj<SnackbarService>;
  let dialog: jasmine.SpyObj<DialogService>;
  let route: Pick<ActivatedRoute, "queryParams">;
  let router: jasmine.SpyObj<Router>;
  let i18n: jasmine.SpyObj<I18nService>;

  const createFile = (overrides: Partial<DriveFileDto> = {}): DriveFileDto =>
    ({
      id: "file-1",
      name: "report.txt",
      isFolder: false,
      parentId: null,
      type: "text/plain",
      volumeId: "vol-1",
      volumeLabel: "Main",
      ...overrides
    } as DriveFileDto);

  const createVolume = (overrides: Partial<StorageVolumeUsageDto> = {}): StorageVolumeUsageDto =>
    ({
      id: "vol-1",
      label: "Main",
      isDefault: true,
      mountPath: "/mnt/main",
      usedGb: 10,
      totalGb: 20,
      availableGb: 10,
      percent: 50,
      ...overrides
    } as StorageVolumeUsageDto);

  const createComponent = () => new DriveComponent(api, snack, dialog, route as ActivatedRoute, router, i18n);

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<ApiService>("ApiService", [
      "listFolders",
      "listFiles",
      "createFolder",
      "uploadFile",
      "downloadFile",
      "deleteFile",
      "restoreFile",
      "moveFile",
      "moveFileToVolume",
      "updateFile",
      "listDriveVolumes",
      "listDriveVolumesUsage",
      "listGoogleDriveFiles"
    ]);
    snack = jasmine.createSpyObj<SnackbarService>("SnackbarService", ["show"]);
    dialog = jasmine.createSpyObj<DialogService>("DialogService", ["prompt", "confirm"]);
    route = { queryParams: of({}) };
    router = jasmine.createSpyObj<Router>("Router", ["navigate", "navigateByUrl"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string, _fallback?: string, params?: Record<string, string>) => {
      if (params?.["name"]) return `${key}:${params["name"]}`;
      if (params?.["value"]) return `${key}:${params["value"]}`;
      if (params?.["used"] && params?.["total"]) return `${key}:${params["used"]}/${params["total"]}`;
      return key;
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("initializes from query params and loads folders, files, volumes, usage, and Google Drive", () => {
    route.queryParams = of({ search: "docs", select: "file-2", trash: "1" });
    api.listFolders.and.returnValues(
      of({ items: [createFile({ id: "folder-1", name: "Docs", isFolder: true })] }) as unknown as ReturnType<ApiService["listFolders"]>,
      of({ items: [] }) as unknown as ReturnType<ApiService["listFolders"]>
    );
    api.listFiles.and.returnValue(
      of({ items: [createFile(), createFile({ id: "folder-x", isFolder: true })] }) as unknown as ReturnType<ApiService["listFiles"]>
    );
    api.listDriveVolumes.and.returnValue(
      of({ items: [createVolume()] }) as unknown as ReturnType<ApiService["listDriveVolumes"]>
    );
    api.listDriveVolumesUsage.and.returnValue(
      of({ items: [createVolume()] }) as unknown as ReturnType<ApiService["listDriveVolumesUsage"]>
    );
    api.listGoogleDriveFiles.and.returnValue(
      of([{ id: "g1", name: "Cloud doc", mimeType: "text/plain" }]) as unknown as ReturnType<ApiService["listGoogleDriveFiles"]>
    );

    const component = createComponent();
    component.ngOnInit();

    expect(component.searchTerm).toBe("docs");
    expect(component.highlightId).toBe("file-2");
    expect(component.showTrash).toBeTrue();
    expect(component.crumbs[0].label).toBe("drive.title");
    expect(component.files.length).toBe(1);
    expect(component.folders.length).toBe(1);
    expect(component.selectedVolumeId).toBe("vol-1");
    expect(component.volumesUsage.length).toBe(1);
    expect(component.googleDriveConnected).toBeTrue();
    expect(component.googleDriveFiles.length).toBe(1);
  });

  it("handles load failures for files, volumes usage, and Google Drive", () => {
    api.listFolders.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listFolders"]>);
    api.listFiles.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listFiles"]>);
    api.listDriveVolumes.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listDriveVolumes"]>);
    api.listDriveVolumesUsage.and.returnValue(
      throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listDriveVolumesUsage"]>
    );
    api.listGoogleDriveFiles.and.returnValue(
      throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listGoogleDriveFiles"]>
    );

    const component = createComponent();
    component.ngOnInit();

    expect(component.errorFriendly).toBe("drive.error.loadFailed");
    expect(component.volumesUsageError).toBe("dashboard.volumes.error");
    expect(component.googleDriveError).toBe("drive.google.error");
    expect(component.googleDriveConnected).toBeFalse();
    expect(component.selectedVolumeId).toBeNull();
  });

  it("uploads files, tracks progress, and surfaces upload errors", () => {
    const uploadEvents = new Subject<unknown>();
    api.uploadFile.and.returnValue(uploadEvents as unknown as ReturnType<ApiService["uploadFile"]>);
    api.listFolders.and.returnValue(of({ items: [] }) as unknown as ReturnType<ApiService["listFolders"]>);
    api.listFiles.and.returnValue(of({ items: [] }) as unknown as ReturnType<ApiService["listFiles"]>);

    const component = createComponent();
    component.selectedVolumeId = "vol-1";
    component.onUpload([new File(["hello"], "hello.txt", { type: "text/plain" })]);

    uploadEvents.next({ type: HttpEventType.UploadProgress, loaded: 25, total: 100 });
    expect(component.uploadProgress).toBe(25);
    expect(component.uploading).toBeTrue();

    uploadEvents.next({ type: HttpEventType.Response });
    expect(component.uploading).toBeFalse();
    expect(component.uploadProgress).toBe(0);
    expect(snack.show).toHaveBeenCalledWith("drive.status.uploadDone:hello.txt", "success");

    const failingEvents = new Subject<unknown>();
    api.uploadFile.and.returnValue(failingEvents as unknown as ReturnType<ApiService["uploadFile"]>);
    component.onUpload([new File(["oops"], "oops.txt", { type: "text/plain" })]);
    failingEvents.error(new Error("boom"));
    expect(snack.show).toHaveBeenCalledWith("drive.error.uploadFailed", "error");
  });

  it("updates folder selection, breadcrumbs, and search state", () => {
    const component = createComponent();
    spyOn(component, "loadFiles");
    const folder = createFile({ id: "folder-1", name: "Docs", isFolder: true });

    component.onFolderSelected(folder);
    expect(component.selectedFolderId).toBe("folder-1");
    expect(component.currentFolderLabel).toBe("Docs");
    expect(component.crumbs[1].label).toBe("Docs");
    expect(component.loadFiles).toHaveBeenCalled();

    component.clearSearch();
    expect(component.searchTerm).toBe("");

    component.onCrumbNavigate({ id: null, label: "drive.title" });
    expect(component.selectedFolderId).toBeNull();
  });

  it("manages selection, sharing, fab state, and empty state", () => {
    const component = createComponent();
    const file = createFile();
    component.files = [file];

    component.onToggleSelection(file);
    expect(component.hasSelection()).toBeTrue();
    expect(component.selectedFiles()).toEqual([file]);
    expect(component.primarySelectedFile()).toEqual(file);

    component.shareFile(file);
    expect(component.sharePanelOpen).toBeTrue();
    expect(component.shareTargetType).toBe("file");
    component.closeSharePanel();
    expect(component.sharePanelOpen).toBeFalse();

    component.toggleFab();
    expect(component.fabOpen).toBeTrue();
    component.closeFab();
    expect(component.fabOpen).toBeFalse();

    component.clearSelection();
    component.files = [];
    component.folders = [];
    expect(component.isEmptyState()).toBeTrue();
  });

  it("opens files according to type and routes photos navigation", () => {
    const component = createComponent();
    spyOn(component, "onFolderSelected");
    spyOn(component, "openPdfViewer");
    spyOn(component, "openImageViewer");
    spyOn(component, "openVideoViewer");
    spyOn(component, "downloadFile");

    component.onOpen(createFile({ id: "folder-1", isFolder: true }));
    component.onOpen(createFile({ name: "doc.pdf", type: "application/pdf" }));
    component.onOpen(createFile({ name: "photo.png", type: "image/png" }));
    component.onOpen(createFile({ name: "clip.mp4", type: "video/mp4" }));
    component.onOpen(createFile({ name: "report.txt", type: "text/plain" }));

    expect(component.onFolderSelected).toHaveBeenCalled();
    expect(component.openPdfViewer).toHaveBeenCalled();
    expect(component.openImageViewer).toHaveBeenCalled();
    expect(component.openVideoViewer).toHaveBeenCalled();
    expect(component.downloadFile).toHaveBeenCalled();

    component.openInPhotos(createFile({ id: "photo-1" }));
    expect(router.navigate).toHaveBeenCalledWith(["/photos"], { queryParams: { fileId: "photo-1" } });
  });

  it("handles drag and drop for folder, root, and volume targets", () => {
    const component = createComponent();
    const folder = createFile({ id: "folder-1", isFolder: true });
    const file = createFile({ id: "file-1", parentId: "old-parent" });
    const volume = createVolume({ id: "vol-2" });
    const dragged = new File(["x"], "drag.txt", { type: "text/plain" });
    const event = {
      preventDefault: jasmine.createSpy("preventDefault"),
      dataTransfer: { files: [dragged], types: ["Files"] }
    } as never;

    spyOn(component as never, "uploadToTarget");
    api.moveFile.and.returnValue(of({} as never) as unknown as ReturnType<ApiService["moveFile"]>);
    api.moveFileToVolume.and.returnValue(
      of({ volumeId: "vol-2", volumeLabel: "Archive" }) as unknown as ReturnType<ApiService["moveFileToVolume"]>
    );
    spyOn(component, "loadFiles");
    spyOn(component as never, "loadVolumesUsage");

    component.onFolderDragOver(event, folder);
    expect(component.dragOverFolderId).toBe("folder-1");

    component.onFolderDrop(event, folder);
    expect((component as unknown as { uploadToTarget: unknown }).uploadToTarget).toHaveBeenCalledWith(
      [dragged],
      "folder-1",
      null
    );

    component.draggingFile = file;
    component.onRootDrop(event);
    expect(api.moveFile).toHaveBeenCalledWith("file-1", null);

    component.draggingFile = file;
    component.onVolumeDrop(event, volume);
    expect(api.moveFileToVolume).toHaveBeenCalledWith("file-1", "vol-2");
    expect((file as { volumeLabel?: string }).volumeLabel).toBe("Archive");

    component.onFileDragEnd();
    expect(component.draggingFile).toBeNull();
    expect(component.dragOverVolumeId).toBeNull();
  });

  it("formats sizes, file types, volume lines, and view preferences", () => {
    const component = createComponent();
    const volume = createVolume();

    expect(component.formatSize()).toBe("—");
    expect(component.formatSize(512)).toBe("512 B");
    expect(component.formatSize(2048)).toBe("2.0 KB");
    expect(component.formatSize(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(component.fileTypeLabel(createFile({ isFolder: true }))).toBe("drive.file.folder");
    expect(component.fileTypeLabel(createFile({ name: "report.pdf", type: "" }))).toBe("PDF");
    expect(component.volumePercent(volume)).toBe(50);
    expect(component.formatGb(1.5)).toBe("1.50 GB");
    expect(component.usageLine(volume)).toBe("dashboard.volumes.usage:10.00 GB/20.00 GB");
    expect(component.freeLine(volume)).toBe("dashboard.volumes.free:10.00 GB");
    expect(component.isPdf(createFile({ name: "doc.pdf", type: "" }))).toBeTrue();
    expect(component.isImage(createFile({ name: "photo.nef", type: "" }))).toBeTrue();
    expect(component.isVideo(createFile({ name: "clip.webm", type: "" }))).toBeTrue();

    component.setView("grid");
    expect(localStorage.getItem("driveView")).toBe("grid");
    localStorage.setItem("driveView", "list");
    (component as unknown as { loadViewMode: () => void }).loadViewMode();
    expect(component.viewMode).toBe("list");

    component.selectVolume(volume);
    expect(component.selectedVolumeId).toBe("vol-1");
    component.onVolumeChange({ target: { value: "" } } as never);
    expect(component.selectedVolumeId).toBeNull();
  });

  it("downloads files and opens pdf/media viewers with cleanup", () => {
    const component = createComponent();
    const blob = new Blob(["hello"], { type: "text/plain" });
    api.downloadFile.and.returnValue(of({ body: blob }) as unknown as ReturnType<ApiService["downloadFile"]>);
    const createObjectURLSpy = spyOn(URL, "createObjectURL").and.returnValues("blob:file", "blob:pdf", "blob:media");
    const revokeObjectURLSpy = spyOn(URL, "revokeObjectURL");
    const click = jasmine.createSpy("click");
    spyOn(document, "createElement").and.returnValue({ click } as never);

    component.downloadFile(createFile({ name: "report.txt" }));
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:file");

    component.openPdfViewer(createFile({ id: "pdf-1", name: "doc.pdf" }));
    expect(component.pdfViewerOpen).toBeTrue();
    expect(component.pdfViewerUrl).toBe("blob:pdf");
    component.closePdfViewer();
    expect(component.pdfViewerUrl).toBeNull();

    component.openImageViewer(createFile({ id: "img-1", name: "photo.png" }));
    expect(component.mediaViewerType).toBe("image");
    expect(component.mediaViewerUrl).toBe("blob:media");
    component.closeMediaViewer();
    expect(component.mediaViewerUrl).toBeNull();

    expect(createObjectURLSpy).toHaveBeenCalledTimes(3);
  });

  it("surfaces download and viewer errors plus restore, delete, rename, and trash actions", async () => {
    const component = createComponent();
    const file = createFile({ id: "file-1", name: "report.txt" });

    api.downloadFile.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["downloadFile"]>);
    component.downloadFile(file);
    component.openPdfViewer(file);
    component.openVideoViewer(file);
    expect(snack.show).toHaveBeenCalledWith("drive.error.downloadFailed", "error");
    expect(component.pdfViewerError).toBe("drive.pdf.error");
    expect(component.mediaViewerError).toBe("drive.media.error");

    api.restoreFile.and.returnValue(of({} as never) as unknown as ReturnType<ApiService["restoreFile"]>);
    spyOn(component, "loadFiles");
    component.restoreFile(file);
    expect(component.loadFiles).toHaveBeenCalled();

    dialog.confirm.and.resolveTo(true);
    api.deleteFile.and.returnValue(of(void 0) as unknown as ReturnType<ApiService["deleteFile"]>);
    await component.deleteFile(file);
    expect(api.deleteFile).toHaveBeenCalledWith("file-1");

    dialog.prompt.and.resolveTo("renamed.txt");
    api.updateFile.and.returnValue(of({ id: "file-1", name: "renamed.txt" }) as unknown as ReturnType<ApiService["updateFile"]>);
    component.renameFile(file);
    await Promise.resolve();
    expect((file as { name?: string }).name).toBe("renamed.txt");
    expect(snack.show).toHaveBeenCalledWith("drive.status.renamed", "success");

    component.toggleTrash();
    expect(router.navigate).toHaveBeenCalled();
  });

  it("opens settings for Google Drive and clears object urls on destroy", () => {
    const component = createComponent();
    const revokeObjectURLSpy = spyOn(URL, "revokeObjectURL");
    component.pdfViewerUrl = "blob:pdf";
    component.mediaViewerUrl = "blob:media";

    component.openGoogleSettings();
    component.ngOnDestroy();

    expect(router.navigateByUrl).toHaveBeenCalledWith("/settings");
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:pdf");
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:media");
  });

  it("covers cancelled and failed folder, delete, rename, move, and restore actions", async () => {
    const component = createComponent();
    const file = createFile({ id: "file-1", name: "report.txt", parentId: "folder-1", volumeId: "vol-1" });
    spyOn(component, "loadFiles");

    dialog.prompt.and.resolveTo(null);
    await component.createFolder();
    expect(api.createFolder).not.toHaveBeenCalled();

    dialog.prompt.and.resolveTo("Docs");
    api.createFolder.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["createFolder"]>);
    await component.createFolder();
    expect(snack.show).toHaveBeenCalledWith("drive.error.createFolderFailed", "error");

    dialog.confirm.and.resolveTo(false);
    await component.deleteFile(file);
    expect(api.deleteFile).not.toHaveBeenCalled();

    dialog.confirm.and.resolveTo(true);
    api.deleteFile.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["deleteFile"]>);
    await component.deleteFile(file);
    expect(snack.show).toHaveBeenCalledWith("drive.error.deleteFailed", "error");

    api.restoreFile.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["restoreFile"]>);
    component.restoreFile(file);
    expect(snack.show).toHaveBeenCalledWith("drive.error.restoreFailed", "error");

    dialog.prompt.and.resolveTo("report.txt");
    component.renameFile(file);
    await Promise.resolve();
    expect(api.updateFile).not.toHaveBeenCalled();

    dialog.prompt.and.resolveTo("renamed.txt");
    api.updateFile.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["updateFile"]>);
    component.renameFile(file);
    await Promise.resolve();
    expect(snack.show).toHaveBeenCalledWith("drive.error.renameFailed", "error");

    api.moveFile.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["moveFile"]>);
    (component as unknown as { moveFileToFolder: (item: DriveFileDto, folderId: string | null) => void }).moveFileToFolder(
      file,
      "folder-1"
    );
    expect(api.moveFile).not.toHaveBeenCalled();
    (component as unknown as { moveFileToFolder: (item: DriveFileDto, folderId: string | null) => void }).moveFileToFolder(
      file,
      "folder-2"
    );
    expect(snack.show).toHaveBeenCalledWith("drive.error.moveFailed", "error");

    api.moveFileToVolume.and.returnValue(
      throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["moveFileToVolume"]>
    );
    (component as unknown as { moveFileToVolume: (item: DriveFileDto, volume: StorageVolumeUsageDto) => void }).moveFileToVolume(
      file,
      createVolume({ id: "vol-1" })
    );
    expect(api.moveFileToVolume).not.toHaveBeenCalled();
    (component as unknown as { moveFileToVolume: (item: DriveFileDto, volume: StorageVolumeUsageDto) => void }).moveFileToVolume(
      file,
      createVolume({ id: "vol-2" })
    );
    expect(snack.show).toHaveBeenCalledWith("drive.error.moveFailed", "error");
  });

  it("covers picker, selection toggle, folder sharing, and default labels", () => {
    const component = createComponent();
    const file = createFile({ id: "file-1", name: undefined, type: undefined });
    const folder = createFile({ id: "folder-1", name: "Folder", isFolder: true });
    const fileClick = jasmine.createSpy("fileClick");
    const folderClick = jasmine.createSpy("folderClick");
    component.fileInput = { nativeElement: { click: fileClick } as unknown as HTMLInputElement };
    component.folderInput = { nativeElement: { click: folderClick } as unknown as HTMLInputElement };

    component.openFilePicker();
    component.openFolderPicker();
    component.files = [file];
    component.onToggleSelection(file);
    component.onToggleSelection(file);
    component.shareFile(folder);
    component.selectedFolderId = "folder-1";
    component.currentFolderLabel = "";
    (component as unknown as { updateCrumbs: () => void }).updateCrumbs();

    expect(fileClick).toHaveBeenCalled();
    expect(folderClick).toHaveBeenCalled();
    expect(component.hasSelection()).toBeFalse();
    expect(component.primarySelectedFile()).toBeNull();
    expect(component.shareTargetType).toBe("folder");
    expect(component.displayName()).toBe("");
    expect(component.fileTypeLabel(file)).toBe("drive.file.file");
    expect(component.crumbs[1].label).toBe("drive.folder.default");
  });

  it("covers guarded drag and drop branches and external file uploads", () => {
    const component = createComponent();
    const folder = createFile({ id: "folder-1", isFolder: true });
    const file = createFile({ id: "file-1", isFolder: false, parentId: "old-parent" });
    const upload = new File(["x"], "drop.txt", { type: "text/plain" });
    const emptyEvent = {
      preventDefault: jasmine.createSpy("preventDefault"),
      dataTransfer: null
    } as never;
    const externalEvent = {
      preventDefault: jasmine.createSpy("preventDefault"),
      dataTransfer: { files: [upload], types: ["Files"] }
    } as never;
    spyOn(component as never, "uploadToTarget");
    api.moveFile.and.returnValue(of({} as never) as unknown as ReturnType<ApiService["moveFile"]>);

    component.onFileDragStart(folder);
    expect(component.draggingFile).toBeNull();
    component.onFileDragStart(file);
    expect(component.draggingFile).toBe(file);
    component.draggingFile = null;

    component.onFolderDragOver(emptyEvent, folder);
    component.onFolderDrop(emptyEvent, folder);
    component.onRootDragOver(emptyEvent);
    component.onRootDrop(emptyEvent);
    component.onVolumeDragOver(emptyEvent, createVolume());
    component.onVolumeDrop(emptyEvent, createVolume());
    expect((emptyEvent as { preventDefault: jasmine.Spy }).preventDefault).not.toHaveBeenCalled();

    component.onFolderDragOver(externalEvent, folder);
    component.onFolderDragLeave(folder);
    component.onFolderDrop(externalEvent, folder);
    component.onRootDragOver(externalEvent);
    component.onRootDrop(externalEvent);
    component.onVolumeDragOver(externalEvent, createVolume({ id: "vol-2" }));
    component.onVolumeDragLeave(createVolume({ id: "vol-2" }));
    component.onVolumeDrop(externalEvent, createVolume({ id: "vol-2" }));

    expect((externalEvent as { preventDefault: jasmine.Spy }).preventDefault).toHaveBeenCalled();
    expect((component as unknown as { uploadToTarget: jasmine.Spy }).uploadToTarget).toHaveBeenCalledWith(
      [upload],
      "folder-1",
      null
    );
    expect((component as unknown as { uploadToTarget: jasmine.Spy }).uploadToTarget).toHaveBeenCalledWith(
      [upload],
      null,
      null
    );
    expect((component as unknown as { uploadToTarget: jasmine.Spy }).uploadToTarget).toHaveBeenCalledWith(
      [upload],
      null,
      "vol-2"
    );
  });

  it("covers volume defaults, stored selection, empty Google items, and nullable formatting", () => {
    localStorage.setItem("driveVolume", "vol-2");
    api.listDriveVolumes.and.returnValue(
      of({ items: [createVolume({ id: "vol-1", isDefault: false }), createVolume({ id: "vol-2", isDefault: false })] }) as unknown as ReturnType<
        ApiService["listDriveVolumes"]
      >
    );
    api.listDriveVolumesUsage.and.returnValue(
      of({ items: [] }) as unknown as ReturnType<ApiService["listDriveVolumesUsage"]>
    );
    api.listGoogleDriveFiles.and.returnValue(of(null) as unknown as ReturnType<ApiService["listGoogleDriveFiles"]>);

    const component = createComponent();
    (component as unknown as { loadVolumes: () => void }).loadVolumes();
    (component as unknown as { loadVolumesUsage: () => void }).loadVolumesUsage();
    component.loadGoogleDriveFiles("folder-1");
    component.onVolumeChange({ target: { value: "vol-1" } } as never);

    expect(component.selectedVolumeId).toBe("vol-1");
    expect(localStorage.getItem("driveVolume")).toBe("vol-1");
    expect(component.volumesUsage).toEqual([]);
    expect(component.googleDriveFiles).toEqual([]);
    expect(component.googleDriveConnected).toBeTrue();
    expect(component.volumePercent(createVolume({ percent: undefined }))).toBe(0);
    expect(component.formatGb(null)).toBe("—");
    expect(component.usageLine(createVolume({ usedGb: null }))).toBe("dashboard.volumes.noData");
    expect(component.freeLine(createVolume({ availableGb: null }))).toBe("—");
    expect(component.isPdf(createFile({ name: undefined, type: undefined }))).toBeFalse();
    expect(component.isImage(createFile({ name: undefined, type: undefined }))).toBeFalse();
    expect(component.isVideo(createFile({ name: undefined, type: undefined }))).toBeFalse();
  });
});
