import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from "@angular/core";
import { DomSanitizer, SafeResourceUrl } from "@angular/platform-browser";
import { HttpEventType } from "@angular/common/http";
import { forkJoin, of, catchError } from "rxjs";
import { ActivatedRoute, Router } from "@angular/router";
import {
  ApiService,
  type GoogleDriveFileDto,
  type StorageVolumeDto,
  type StorageVolumeUsageDto
} from "../../core/api/api.service";
import { DriveFileDto, ShareTargetType } from "personal-cloud-shared";
import { FileTableComponent } from "./components/file-table.component";
import { FileGridComponent } from "./components/file-grid.component";
import { ButtonComponent } from "../../core/ui/button.component";
import { BreadcrumbsComponent, Crumb } from "../../core/ui/breadcrumbs.component";
import { ProgressBarComponent } from "../../core/ui/progress-bar.component";
import { MenuComponent } from "../../core/ui/menu.component";
import { MenuItemComponent } from "../../core/ui/menu-item.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { DialogService } from "../../core/ui/dialog.service";
import { normalizeFilenameForDisplay } from "../../core/utils/filename.util";
import { I18nService } from "../../core/utils/i18n.service";
import { SharePanelComponent } from "../share-panel/share-panel.component";
import { UploadDropzoneComponent } from "./components/upload-dropzone.component";

@Component({
  selector: "app-drive",
  standalone: true,
  imports: [
    CommonModule,
    FileTableComponent,
    FileGridComponent,
    ButtonComponent,
    BreadcrumbsComponent,
    ProgressBarComponent,
    MenuComponent,
    MenuItemComponent,
    SharePanelComponent,
    UploadDropzoneComponent
  ],
  templateUrl: "./drive.component.html",
  styleUrls: ["./drive.component.css"]
})
export class DriveComponent implements OnInit, OnDestroy {
  files: DriveFileDto[] = [];
  folders: DriveFileDto[] = [];
  selectedFolderId: string | null = null;
  currentFolderLabel = "";
  loading = false;
  errorFriendly: string | null = null;
  searchTerm = "";
  showTrash = false;
  uploading = false;
  uploadProgress = 0;
  crumbs: Crumb[] = [];
  selectedIds = new Set<string>();
  fabOpen = false;
  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;
  draggingFile: DriveFileDto | null = null;
  dragOverFolderId: string | null = null;
  dragOverRoot = false;
  highlightId: string | null = null;
  viewMode: "list" | "grid" = "list";
  volumes: StorageVolumeDto[] = [];
  selectedVolumeId: string | null = null;
  volumesUsage: StorageVolumeUsageDto[] = [];
  volumesUsageLoading = false;
  volumesUsageError: string | null = null;
  dragOverVolumeId: string | null = null;
  googleDriveFiles: GoogleDriveFileDto[] = [];
  googleDriveLoading = false;
  googleDriveError: string | null = null;
  googleDriveConnected = false;

  pdfViewerOpen = false;
  pdfViewerUrl: string | null = null;
  pdfViewerSafeUrl: SafeResourceUrl | null = null;
  pdfViewerName: string | null = null;
  pdfViewerLoading = false;
  pdfViewerError: string | null = null;
  mediaViewerOpen = false;
  mediaViewerType: "image" | "video" | null = null;
  mediaViewerUrl: string | null = null;
  mediaViewerName: string | null = null;
  mediaViewerLoading = false;
  mediaViewerError: string | null = null;

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;
  @ViewChild("folderInput") folderInput?: ElementRef<HTMLInputElement>;

  constructor(
    private api: ApiService,
    private snack: SnackbarService,
    private dialog: DialogService,
    private route: ActivatedRoute,
    private router: Router,
    private sanitizer: DomSanitizer,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.crumbs = [{ label: this.i18n.t("drive.title"), active: true }];
    this.loadViewMode();
    this.loadVolumes();
    this.loadVolumesUsage();
    this.loadGoogleDriveFiles();
    this.route.queryParams.subscribe((params) => {
      this.searchTerm = (params["search"] || "").toString();
      this.highlightId = params["select"] ? params["select"].toString() : null;
      this.showTrash = params["trash"] === "1" || params["trash"] === "true";
      this.loadFiles();
    });
  }

  ngOnDestroy(): void {
    this.revokePdfUrl();
    this.revokeMediaUrl();
  }

  loadFiles() {
    this.loading = true;
    this.errorFriendly = null;
    this.selectedIds.clear();

    const folders$ = this.api.listFolders({ parentId: this.selectedFolderId || undefined }).pipe(
      catchError(() => {
        this.errorFriendly = this.i18n.t("drive.error.loadFailed");
        return of({ items: [] as DriveFileDto[] });
      })
    );

    const files$ = this.api
      .listFiles({
        folderId: this.selectedFolderId || undefined,
        search: this.searchTerm || undefined,
        trashed: this.showTrash || undefined
      })
      .pipe(
        catchError(() => {
          this.errorFriendly = this.i18n.t("drive.error.loadFailed");
          return of({ items: [] as DriveFileDto[] });
        })
      );

    forkJoin({ folders: folders$, files: files$ }).subscribe({
      next: ({ folders, files }) => {
        this.loading = false;
        this.folders = folders.items || [];
        this.files = (files.items || []).filter((item) => !item.isFolder);
        this.updateCrumbs();
      },
      error: () => {
        this.loading = false;
        this.errorFriendly = this.i18n.t("drive.error.loadFailed");
      }
    });
  }

  async createFolder() {
    const name = await this.dialog.prompt({
      title: this.i18n.t("drive.dialog.newFolder.title"),
      message: this.i18n.t("drive.dialog.newFolder.message"),
      placeholder: this.i18n.t("drive.dialog.newFolder.placeholder")
    });
    if (!name) return;
    this.api.createFolder({ name, parentId: this.selectedFolderId || undefined }).subscribe({
      next: () => this.loadFiles(),
      error: () => this.snack.show(this.i18n.t("drive.error.createFolderFailed"), "error")
    });
  }

  onFolderSelected(folder: DriveFileDto | null) {
    this.selectedFolderId = folder ? folder.id : null;
    this.currentFolderLabel = folder?.name || "";
    this.updateCrumbs();
    this.loadFiles();
  }

  onUpload(files: FileList | File[]) {
    this.uploadToTarget(Array.from(files), this.selectedFolderId || null, this.selectedVolumeId || null);
  }

  private uploadToTarget(files: File[], folderId: string | null, volumeId: string | null) {
    files.forEach((file) => {
      this.uploading = true;
      this.api.uploadFile(folderId, file, volumeId).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress = Math.round((100 * event.loaded) / event.total);
          }
          if (event.type === HttpEventType.Response) {
            this.uploadProgress = 0;
            this.uploading = false;
            this.loadFiles();
            this.snack.show(this.i18n.t("drive.status.uploadDone", undefined, { name: file.name }), "success");
          }
        },
        error: () => {
          this.uploading = false;
          this.uploadProgress = 0;
          this.snack.show(this.i18n.t("drive.error.uploadFailed"), "error");
        }
      });
    });
  }

  private hasExternalFiles(event: DragEvent): boolean {
    const dt = event.dataTransfer;
    if (!dt) return false;
    if (dt.files && dt.files.length > 0) return true;
    return Array.from(dt.types || []).includes("Files");
  }

  openFilePicker() {
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.click();
    }
  }

  openFolderPicker() {
    if (this.folderInput?.nativeElement) {
      this.folderInput.nativeElement.click();
    }
  }

  downloadFile(file: DriveFileDto) {
    this.api.downloadFile(file.id).subscribe({
      next: (resp) => {
        const blob = resp.body as Blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = this.displayName(file.name);
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.snack.show(this.i18n.t("drive.error.downloadFailed"), "error")
    });
  }

  async deleteFile(file: DriveFileDto) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t("common.delete"),
      message: this.i18n.t("drive.dialog.delete.message", undefined, { name: file.name })
    });
    if (!ok) return;
    this.api.deleteFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: () => this.snack.show(this.i18n.t("drive.error.deleteFailed"), "error")
    });
  }

  restoreFile(file: DriveFileDto) {
    this.api.restoreFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: () => this.snack.show(this.i18n.t("drive.error.restoreFailed"), "error")
    });
  }

  toggleTrash() {
    this.showTrash = !this.showTrash;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { trash: this.showTrash ? "1" : null },
      queryParamsHandling: "merge"
    });
    this.loadFiles();
  }

  clearSearch() {
    this.searchTerm = "";
    this.loadFiles();
  }

  onToggleSelection(file: DriveFileDto) {
    if (this.selectedIds.has(file.id)) {
      this.selectedIds.delete(file.id);
    } else {
      this.selectedIds.add(file.id);
    }
  }

  onOpen(file: DriveFileDto) {
    if (file.isFolder) {
      this.onFolderSelected(file);
    } else if (this.isPdf(file)) {
      this.openPdfViewer(file);
    } else if (this.isImage(file)) {
      this.openImageViewer(file);
    } else if (this.isVideo(file)) {
      this.openVideoViewer(file);
    } else {
      this.downloadFile(file);
    }
  }

  openInPhotos(file: DriveFileDto) {
    this.router.navigate(["/photos"], { queryParams: { fileId: file.id } });
  }

  onFileDragStart(file: DriveFileDto) {
    if (file.isFolder) return;
    this.draggingFile = file;
  }

  onFileDragEnd() {
    this.draggingFile = null;
    this.dragOverFolderId = null;
    this.dragOverRoot = false;
    this.dragOverVolumeId = null;
  }

  onFolderDragOver(event: DragEvent, folder: DriveFileDto) {
    if (!this.draggingFile && !this.hasExternalFiles(event)) return;
    event.preventDefault();
    this.dragOverFolderId = folder.id;
  }

  onFolderDragLeave(folder: DriveFileDto) {
    if (this.dragOverFolderId === folder.id) {
      this.dragOverFolderId = null;
    }
  }

  onFolderDrop(event: DragEvent, folder: DriveFileDto) {
    if (!this.draggingFile && !this.hasExternalFiles(event)) return;
    event.preventDefault();
    this.dragOverFolderId = null;
    this.dragOverRoot = false;
    if (this.draggingFile) {
      this.moveFileToFolder(this.draggingFile, folder.id);
      return;
    }
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length) this.uploadToTarget(files, folder.id, this.selectedVolumeId || null);
  }

  onRootDragOver(event: DragEvent) {
    if (!this.draggingFile && !this.hasExternalFiles(event)) return;
    event.preventDefault();
    this.dragOverRoot = true;
  }

  onRootDrop(event: DragEvent) {
    if (!this.draggingFile && !this.hasExternalFiles(event)) return;
    event.preventDefault();
    this.dragOverRoot = false;
    this.dragOverFolderId = null;
    if (this.draggingFile) {
      this.moveFileToFolder(this.draggingFile, null);
      return;
    }
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length) this.uploadToTarget(files, this.selectedFolderId || null, this.selectedVolumeId || null);
  }

  onVolumeDragOver(event: DragEvent, volume: StorageVolumeUsageDto) {
    if (!this.draggingFile && !this.hasExternalFiles(event)) return;
    event.preventDefault();
    this.dragOverVolumeId = volume.id;
  }

  onVolumeDragLeave(volume: StorageVolumeUsageDto) {
    if (this.dragOverVolumeId === volume.id) {
      this.dragOverVolumeId = null;
    }
  }

  onVolumeDrop(event: DragEvent, volume: StorageVolumeUsageDto) {
    if (!this.draggingFile && !this.hasExternalFiles(event)) return;
    event.preventDefault();
    this.dragOverVolumeId = null;
    if (this.draggingFile) {
      this.moveFileToVolume(this.draggingFile, volume);
      return;
    }
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length) this.uploadToTarget(files, this.selectedFolderId || null, volume.id);
  }

  private moveFileToFolder(file: DriveFileDto, folderId: string | null) {
    if (file.parentId === folderId) return;
    this.api.moveFile(file.id, folderId).subscribe({
      next: () => {
        this.snack.show(this.i18n.t("drive.status.moved"), "success");
        this.loadFiles();
      },
      error: () => this.snack.show(this.i18n.t("drive.error.moveFailed"), "error")
    });
  }

  private moveFileToVolume(file: DriveFileDto, volume: StorageVolumeUsageDto) {
    if (file.volumeId === volume.id) return;
    this.api.moveFileToVolume(file.id, volume.id).subscribe({
      next: (updated) => {
        file.volumeId = updated.volumeId;
        file.volumeLabel = updated.volumeLabel;
        this.snack.show(this.i18n.t("drive.status.moved"), "success");
        this.loadFiles();
        this.loadVolumesUsage();
      },
      error: () => this.snack.show(this.i18n.t("drive.error.moveFailed"), "error")
    });
  }

  hasSelection() {
    return this.selectedIds.size > 0;
  }

  clearSelection() {
    this.selectedIds.clear();
  }

  selectedFiles(): DriveFileDto[] {
    return this.files.filter((f) => this.selectedIds.has(f.id));
  }

  primarySelectedFile(): DriveFileDto | null {
    return this.selectedFiles()[0] ?? null;
  }

  private updateCrumbs() {
    if (!this.selectedFolderId) {
      this.crumbs = [{ label: this.i18n.t("drive.title"), active: true }];
      return;
    }
    this.crumbs = [
      { label: this.i18n.t("drive.title"), id: null, clickable: true },
      { label: this.currentFolderLabel || this.i18n.t("drive.folder.default"), active: true }
    ];
  }

  onCrumbNavigate(crumb: Crumb) {
    if (crumb.id === null) {
      this.onFolderSelected(null);
    }
  }

  toggleFab() {
    this.fabOpen = !this.fabOpen;
  }

  closeFab() {
    this.fabOpen = false;
  }

  shareFile(file: DriveFileDto) {
    this.shareTargetType = file.isFolder ? "folder" : "file";
    this.shareTargetId = file.id;
    this.shareTargetName = file.name;
    this.sharePanelOpen = true;
  }

  closeSharePanel() {
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
  }

  renameFile(file: DriveFileDto) {
    this.dialog
      .prompt({
        title: this.i18n.t("drive.dialog.rename.title"),
        message: this.i18n.t("drive.dialog.rename.message"),
        defaultValue: file.name
      })
      .then((name) => {
        if (!name || name === file.name) return;
        this.api.updateFile(file.id, { name }).subscribe({
          next: () => {
            file.name = name;
            this.snack.show(this.i18n.t("drive.status.renamed"), "success");
          },
          error: () => this.snack.show(this.i18n.t("drive.error.renameFailed"), "error")
        });
      });
  }

  isEmptyState() {
    return !this.loading && this.files.length === 0 && this.folders.length === 0;
  }

  displayName(name?: string | null) {
    return normalizeFilenameForDisplay(name || "");
  }

  formatSize(size?: number) {
    if (!size) return "—";
    if (size < 1024) return `${size} B`;
    const kb = size / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(1)} GB`;
  }

  fileTypeLabel(file: DriveFileDto) {
    if (file.isFolder) return this.i18n.t("drive.file.folder");
    const name = file.name || "";
    const dotIndex = name.lastIndexOf(".");
    if (dotIndex > 0 && dotIndex < name.length - 1) {
      return name.slice(dotIndex + 1).toUpperCase();
    }
    return file.type || this.i18n.t("drive.file.file");
  }

  isImage(file: DriveFileDto): boolean {
    const type = (file.type || "").toLowerCase();
    if (type.startsWith("image/")) return true;
    const name = (file.name || "").toLowerCase();
    return /\.(jpg|jpeg|png|webp|gif|bmp|tiff|heic|heif|dng|cr2|cr3|nef|arw|raf|orf|rw2|pef|srw|3fr|iiq)$/i.test(
      name
    );
  }

  isVideo(file: DriveFileDto): boolean {
    const type = (file.type || "").toLowerCase();
    if (type.startsWith("video/")) return true;
    const name = (file.name || "").toLowerCase();
    return /\.(mp4|webm|ogg|mov|m4v|mkv|avi)$/i.test(name);
  }

  selectVolume(volume: StorageVolumeUsageDto) {
    this.selectedVolumeId = volume.id;
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem("driveVolume", volume.id);
    } catch {
      // ignore
    }
  }

  volumePercent(volume: StorageVolumeUsageDto) {
    return volume.percent ?? 0;
  }

  formatGb(value?: number | null) {
    if (value === null || value === undefined) return "—";
    return `${value.toFixed(2)} GB`;
  }

  usageLine(volume: StorageVolumeUsageDto) {
    if (volume.usedGb === null || volume.totalGb === null) {
      return this.i18n.t("dashboard.volumes.noData");
    }
    return this.i18n.t("dashboard.volumes.usage", undefined, {
      used: this.formatGb(volume.usedGb),
      total: this.formatGb(volume.totalGb)
    });
  }

  freeLine(volume: StorageVolumeUsageDto) {
    if (volume.availableGb === null) return "—";
    return this.i18n.t("dashboard.volumes.free", undefined, { value: this.formatGb(volume.availableGb) });
  }

  private loadVolumesUsage() {
    this.volumesUsageLoading = true;
    this.volumesUsageError = null;
    this.api.listDriveVolumesUsage().subscribe({
      next: (resp) => {
        this.volumesUsageLoading = false;
        this.volumesUsage = resp.items || [];
      },
      error: () => {
        this.volumesUsageLoading = false;
        this.volumesUsageError = this.i18n.t("dashboard.volumes.error");
        this.volumesUsage = [];
      }
    });
  }

  isPdf(file: DriveFileDto) {
    const type = (file.type || "").toLowerCase();
    if (type.includes("pdf")) return true;
    const name = (file.name || "").toLowerCase();
    return name.endsWith(".pdf");
  }

  openPdfViewer(file: DriveFileDto) {
    this.pdfViewerOpen = true;
    this.pdfViewerLoading = true;
    this.pdfViewerError = null;
    this.pdfViewerName = file.name || "PDF";
    this.revokePdfUrl();
    this.api.downloadFile(file.id).subscribe({
      next: (resp) => {
        const blob = resp.body as Blob;
        this.pdfViewerUrl = URL.createObjectURL(blob);
        this.pdfViewerSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.pdfViewerUrl);
        this.pdfViewerLoading = false;
      },
      error: () => {
        this.pdfViewerLoading = false;
        this.pdfViewerError = this.i18n.t("drive.pdf.error");
      }
    });
  }

  closePdfViewer() {
    this.pdfViewerOpen = false;
    this.pdfViewerLoading = false;
    this.pdfViewerError = null;
    this.pdfViewerName = null;
    this.revokePdfUrl();
  }

  openImageViewer(file: DriveFileDto) {
    this.openMediaViewer(file, "image");
  }

  openVideoViewer(file: DriveFileDto) {
    this.openMediaViewer(file, "video");
  }

  closeMediaViewer() {
    this.mediaViewerOpen = false;
    this.mediaViewerType = null;
    this.mediaViewerLoading = false;
    this.mediaViewerError = null;
    this.mediaViewerName = null;
    this.revokeMediaUrl();
  }

  private openMediaViewer(file: DriveFileDto, type: "image" | "video") {
    this.mediaViewerOpen = true;
    this.mediaViewerType = type;
    this.mediaViewerName = file.name || (type === "video" ? "Video" : "Image");
    this.mediaViewerLoading = true;
    this.mediaViewerError = null;
    this.revokeMediaUrl();
    this.api.downloadFile(file.id).subscribe({
      next: (resp) => {
        const blob = resp.body as Blob;
        this.mediaViewerUrl = URL.createObjectURL(blob);
        this.mediaViewerLoading = false;
      },
      error: () => {
        this.mediaViewerLoading = false;
        this.mediaViewerError = this.i18n.t("drive.media.error");
      }
    });
  }

  private revokePdfUrl() {
    if (this.pdfViewerUrl) {
      URL.revokeObjectURL(this.pdfViewerUrl);
      this.pdfViewerUrl = null;
    }
    this.pdfViewerSafeUrl = null;
  }

  private revokeMediaUrl() {
    if (this.mediaViewerUrl) {
      URL.revokeObjectURL(this.mediaViewerUrl);
      this.mediaViewerUrl = null;
    }
  }

  setView(mode: "list" | "grid") {
    this.viewMode = mode;
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem("driveView", mode);
    } catch {
      // ignore
    }
  }

  private loadViewMode() {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem("driveView");
      if (stored === "list" || stored === "grid") {
        this.viewMode = stored;
      }
    } catch {
      // ignore
    }
  }

  private loadVolumes() {
    this.api.listDriveVolumes().subscribe({
      next: (resp) => {
        this.volumes = resp.items || [];
        const defaultVolume = this.volumes.find((volume) => volume.isDefault) ?? this.volumes[0];
        this.selectedVolumeId = defaultVolume?.id ?? null;
        this.restoreVolumeSelection();
      },
      error: () => {
        this.volumes = [];
        this.selectedVolumeId = null;
      }
    });
  }

  onVolumeChange(event: Event) {
    const value = (event.target as HTMLSelectElement | null)?.value || "";
    this.selectedVolumeId = value || null;
    if (typeof window === "undefined") return;
    try {
      if (this.selectedVolumeId) {
        localStorage.setItem("driveVolume", this.selectedVolumeId);
      } else {
        localStorage.removeItem("driveVolume");
      }
    } catch {
      // ignore
    }
  }

  private restoreVolumeSelection() {
    if (typeof window === "undefined") return;
    if (!this.volumes.length) return;
    try {
      const stored = localStorage.getItem("driveVolume");
      if (!stored) return;
      const exists = this.volumes.some((volume) => volume.id === stored);
      if (exists) {
        this.selectedVolumeId = stored;
      }
    } catch {
      // ignore
    }
  }

  loadGoogleDriveFiles(folderId = "root") {
    this.googleDriveLoading = true;
    this.googleDriveError = null;
    this.api.listGoogleDriveFiles(folderId).subscribe({
      next: (items) => {
        this.googleDriveFiles = items || [];
        this.googleDriveConnected = true;
        this.googleDriveLoading = false;
      },
      error: () => {
        this.googleDriveFiles = [];
        this.googleDriveConnected = false;
        this.googleDriveLoading = false;
        this.googleDriveError = this.i18n.t("drive.google.error");
      }
    });
  }

  openGoogleSettings() {
    this.router.navigateByUrl("/settings");
  }
}
