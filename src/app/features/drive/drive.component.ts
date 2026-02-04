import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import { HttpEventType } from "@angular/common/http";
import { forkJoin, of, catchError } from "rxjs";
import { ActivatedRoute, Router } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { CreateShareRequestDto, DriveFileDto, ShareDto } from "personal-cloud-shared";
import { FileTableComponent } from "./components/file-table.component";
import { FileGridComponent } from "./components/file-grid.component";
import { ButtonComponent } from "../../core/ui/button.component";
import { BreadcrumbsComponent, Crumb } from "../../core/ui/breadcrumbs.component";
import { ProgressBarComponent } from "../../core/ui/progress-bar.component";
import { MenuComponent } from "../../core/ui/menu.component";
import { MenuItemComponent } from "../../core/ui/menu-item.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { DialogService } from "../../core/ui/dialog.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { normalizeFilenameForDisplay } from "../../core/utils/filename.util";
import { I18nService } from "../../core/utils/i18n.service";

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
    MenuItemComponent
  ],
  templateUrl: "./drive.component.html",
  styleUrls: ["./drive.component.css"]
})
export class DriveComponent implements OnInit {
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
  shareLink: string | null = null;
  shareTargetName: string | null = null;
  origin = typeof window !== "undefined" ? window.location.origin : "";
  draggingFile: DriveFileDto | null = null;
  dragOverFolderId: string | null = null;
  dragOverRoot = false;
  highlightId: string | null = null;
  viewMode: "list" | "grid" = "list";

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;

  constructor(
    private api: ApiService,
    private snack: SnackbarService,
    private dialog: DialogService,
    private route: ActivatedRoute,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.crumbs = [{ label: this.i18n.t("drive.title"), active: true }];
    this.loadViewMode();
    this.route.queryParams.subscribe((params) => {
      this.searchTerm = (params["search"] || "").toString();
      this.highlightId = params["select"] ? params["select"].toString() : null;
      this.loadFiles();
    });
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
    Array.from(files).forEach((file) => {
      this.uploading = true;
      this.api.uploadFile(this.selectedFolderId, file).subscribe({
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

  openFilePicker() {
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.click();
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
  }

  onFolderDragOver(event: DragEvent, folder: DriveFileDto) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverFolderId = folder.id;
  }

  onFolderDragLeave(folder: DriveFileDto) {
    if (this.dragOverFolderId === folder.id) {
      this.dragOverFolderId = null;
    }
  }

  onFolderDrop(event: DragEvent, folder: DriveFileDto) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverFolderId = null;
    this.dragOverRoot = false;
    this.moveFileToFolder(this.draggingFile, folder.id);
  }

  onRootDragOver(event: DragEvent) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverRoot = true;
  }

  onRootDrop(event: DragEvent) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverRoot = false;
    this.dragOverFolderId = null;
    this.moveFileToFolder(this.draggingFile, null);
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

  hasSelection() {
    return this.selectedIds.size > 0;
  }

  clearSelection() {
    this.selectedIds.clear();
  }

  selectedFiles(): DriveFileDto[] {
    return this.files.filter((f) => this.selectedIds.has(f.id));
  }

  shareSelected() {
    const files = this.selectedFiles();
    if (!files.length) return;
    this.shareFile(files[0]);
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
    const payload: CreateShareRequestDto = { resourceType: "file", resourceId: file.id };
    this.api.createShare(payload).subscribe({
      next: (share: ShareDto) => {
        this.shareLink = `${this.origin}/s/${share?.token || ""}`;
        this.shareTargetName = file.name;
      },
      error: () => this.snack.show(this.i18n.t("drive.error.shareFailed"), "error")
    });
  }

  copyShareLink() {
    if (!this.shareLink) return;
    copyToClipboard(this.shareLink);
    this.snack.show(this.i18n.t("drive.status.linkCopied"), "success");
  }

  closeShare() {
    this.shareLink = null;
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
}
