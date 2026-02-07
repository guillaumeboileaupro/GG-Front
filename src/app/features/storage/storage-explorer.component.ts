import { CommonModule } from "@angular/common";
import { HttpEventType } from "@angular/common/http";
import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { ShareTargetType } from "personal-cloud-shared";
import {
  ApiService,
  MonitoringDiskListItemDto,
  StorageEntryDto,
  StorageVolumeDto
} from "../../core/api/api.service";
import { DialogService } from "../../core/ui/dialog.service";
import { I18nService } from "../../core/utils/i18n.service";
import { MenuComponent } from "../../core/ui/menu.component";
import { MenuItemComponent } from "../../core/ui/menu-item.component";
import { SharePanelComponent } from "../share-panel/share-panel.component";

type StorageType = "nas" | "ftp" | "local";

type Breadcrumb = {
  label: string;
  path: string | null;
};

type StorageProviderDraft = {
  host: string;
  share: string;
  username: string;
  secret: string;
  port?: string;
};

@Component({
  selector: "app-storage-explorer",
  standalone: true,
  imports: [CommonModule, FormsModule, MenuComponent, MenuItemComponent, SharePanelComponent],
  templateUrl: "./storage-explorer.component.html",
  styleUrls: ["./storage-explorer.component.css"]
})
export class StorageExplorerComponent implements OnInit {
  loading = false;
  uploading = false;
  uploadProgress = 0;
  dragOver = false;
  error = "";
  status = "";
  entries: StorageEntryDto[] = [];
  volumes: StorageVolumeDto[] = [];
  localDisks: MonitoringDiskListItemDto[] = [];
  localDisksWarnings: string[] = [];
  localDisksLoading = false;
  selectedPaths = new Set<string>();
  search = "";
  nasDraft: StorageProviderDraft = { host: "", share: "", username: "", secret: "" };
  ftpDraft: StorageProviderDraft = { host: "", share: "", username: "", secret: "", port: "21" };

  storageType: StorageType = "nas";
  volumeId: string | null = null;
  currentPath = "";
  openMenuId: string | null = null;

  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;
  @ViewChild("folderInput") folderInput?: ElementRef<HTMLInputElement>;

  constructor(
    private api: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    private dialog: DialogService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadProviderDrafts();
    this.loadVolumes();
    this.route.paramMap.subscribe((params) => {
      const type = (params.get("type") || "nas") as StorageType;
      this.storageType = type;
      this.volumeId = params.get("volumeId");
      this.syncFromRoute();
    });
    this.route.queryParamMap.subscribe(() => {
      this.syncFromRoute();
    });
  }

  private syncFromRoute() {
    this.currentPath = this.route.snapshot.queryParamMap.get("path") || "";
    this.selectedPaths.clear();
    this.status = "";
    this.error = "";
    this.openMenuId = null;
    if (this.volumeId) {
      this.loadEntries();
      this.localDisks = [];
      this.localDisksWarnings = [];
      this.localDisksLoading = false;
    } else {
      this.entries = [];
      this.loading = false;
      if (this.storageType === "local") {
        this.loadLocalDisks();
      } else {
        this.localDisks = [];
        this.localDisksWarnings = [];
        this.localDisksLoading = false;
      }
    }
  }

  private loadVolumes() {
    this.api.listStorageVolumes().subscribe({
      next: (resp) => {
        this.volumes = resp.items || [];
      },
      error: () => {
        this.volumes = [];
      }
    });
  }

  loadEntries() {
    if (!this.volumeId) return;
    this.loading = true;
    this.error = "";
    this.openMenuId = null;
    this.api.listStorageEntries(this.volumeId, this.currentPath || "").subscribe({
      next: (resp) => {
        this.currentPath = resp.path || "";
        this.entries = resp.items || [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = this.i18n.t("errors.storage.loadFailed");
      }
    });
  }

  refresh() {
    if (this.volumeId) {
      this.loadEntries();
      return;
    }
    if (this.storageType === "local") {
      this.loadLocalDisks();
      return;
    }
    this.loadVolumes();
  }

  get storageTypeLabel() {
    if (this.storageType === "ftp") return this.i18n.t("storage.type.cloud");
    if (this.storageType === "local") return this.i18n.t("storage.type.local");
    return this.i18n.t("storage.type.nas");
  }

  get volumeLabel() {
    const volume = this.volumes.find((item) => item.id === this.volumeId);
    return volume?.label || this.volumeId || "";
  }

  get volumesForType() {
    return this.volumes.filter((volume) => volume.storageType === this.storageType);
  }

  get showLocalDisksView() {
    return this.storageType === "local" && !this.volumeId;
  }

  get showProviderConfigView() {
    return !this.volumeId && (this.storageType === "nas" || this.storageType === "ftp");
  }

  get showVolumeGridView() {
    return !this.volumeId && !this.showLocalDisksView && this.volumesForType.length > 0;
  }

  get providerDraft() {
    return this.storageType === "nas" ? this.nasDraft : this.ftpDraft;
  }

  get providerTitleKey() {
    return this.storageType === "nas" ? "storage.provider.nas.title" : "storage.provider.ftp.title";
  }

  get providerStatusKey() {
    return this.providerConfigured
      ? "storage.provider.status.connected"
      : "storage.provider.status.unconfigured";
  }

  get providerConfigured() {
    const draft = this.providerDraft;
    return Boolean(draft.host.trim() && draft.username.trim());
  }

  get filteredEntries() {
    const term = this.search.trim().toLowerCase();
    if (!term) return this.entries;
    return this.entries.filter((item) => item.name.toLowerCase().includes(term));
  }

  breadcrumbs(): Breadcrumb[] {
    const crumbs: Breadcrumb[] = [{ label: this.storageTypeLabel, path: null }];
    if (this.volumeId) {
      crumbs.push({ label: this.volumeLabel, path: "" });
    }
    if (!this.currentPath) return crumbs;
    const segments = this.currentPath.split("/").filter(Boolean);
    let acc = "";
    for (const segment of segments) {
      acc = acc ? `${acc}/${segment}` : segment;
      crumbs.push({ label: segment, path: acc });
    }
    return crumbs;
  }

  navigateToPath(path: string | null) {
    if (!this.storageType) return;
    if (!this.volumeId) {
      this.router.navigate(["/storage", this.storageType]);
      return;
    }
    const queryParams = path ? { path } : {};
    this.router.navigate(["/storage", this.storageType, this.volumeId], { queryParams });
  }

  openVolume(volume: StorageVolumeDto) {
    this.router.navigate(["/storage", this.storageType, volume.id]);
  }

  openEntry(entry: StorageEntryDto) {
    if (entry.type === "folder") {
      this.navigateToPath(entry.path);
      return;
    }
    if (!this.volumeId) return;
    const url = this.api.storageFileUrl(this.volumeId, entry.path, false);
    window.open(url, "_blank");
  }

  downloadEntry(entry: StorageEntryDto) {
    if (!this.volumeId || entry.type !== "file") return;
    const url = this.api.storageDownloadUrl(this.volumeId, entry.path);
    window.location.href = url;
  }

  toggleSelect(entry: StorageEntryDto) {
    if (this.selectedPaths.has(entry.path)) {
      this.selectedPaths.delete(entry.path);
      return;
    }
    this.selectedPaths.add(entry.path);
  }

  clearSelection() {
    this.selectedPaths.clear();
  }

  isSelected(entry: StorageEntryDto) {
    return this.selectedPaths.has(entry.path);
  }

  openUploadDialog() {
    this.fileInput?.nativeElement.click();
  }

  openUploadFolderDialog() {
    this.folderInput?.nativeElement.click();
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input?.files ? Array.from(input.files) : [];
    this.uploadFiles(files);
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = "";
    }
  }

  onFolderSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input?.files ? Array.from(input.files) : [];
    this.uploadFiles(files);
    if (this.folderInput?.nativeElement) {
      this.folderInput.nativeElement.value = "";
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.dragOver = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.dragOver = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragOver = false;
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : [];
    this.uploadFiles(files);
  }

  async createFolder() {
    if (!this.volumeId) return;
    const name = await this.dialog.prompt({
      title: this.i18n.t("storage.dialog.newFolder.title"),
      message: this.i18n.t("storage.dialog.newFolder.message"),
      placeholder: this.i18n.t("storage.dialog.newFolder.placeholder")
    });
    if (!name) return;

    const folderName = name.trim();
    if (!folderName) return;
    this.error = "";
    this.status = "";

    this.api.createStorageFolder({ volumeId: this.volumeId, parentPath: this.currentPath, name: folderName }).subscribe({
      next: () => {
        this.status = this.i18n.t("storage.status.folderCreated");
        this.refresh();
      },
      error: (err: Error) => {
        this.error = err.message || this.i18n.t("errors.storage.createFolderFailed");
      }
    });
  }

  async renameEntry(entry: StorageEntryDto) {
    if (!this.volumeId) return;
    const nextName = await this.dialog.prompt({
      title: this.i18n.t("common.rename"),
      message: this.i18n.t("storage.dialog.rename.message"),
      defaultValue: entry.name,
      placeholder: this.i18n.t("storage.dialog.rename.placeholder")
    });
    if (!nextName) return;
    const cleanName = nextName.trim();
    if (!cleanName || cleanName === entry.name) return;

    const parent = this.parentPath(entry.path);
    const destination = parent ? `${parent}/${cleanName}` : cleanName;
    this.moveEntryTo(entry.path, destination, "errors.storage.renameFailed");
  }

  async moveEntry(entry: StorageEntryDto) {
    if (!this.volumeId) return;
    const targetPath = await this.dialog.prompt({
      title: this.i18n.t("storage.action.move"),
      message: this.i18n.t("storage.dialog.move.message"),
      defaultValue: entry.path,
      placeholder: this.i18n.t("storage.dialog.move.placeholder")
    });
    if (!targetPath) return;
    const cleanPath = targetPath.trim();
    if (!cleanPath || cleanPath === entry.path) return;

    const destination = cleanPath.includes("/")
      ? cleanPath
      : this.currentPath
        ? `${this.currentPath}/${cleanPath}`
        : cleanPath;
    this.moveEntryTo(entry.path, destination, "errors.storage.moveFailed");
  }

  async deleteEntry(entry: StorageEntryDto) {
    if (!this.volumeId) return;
    const confirmed = await this.dialog.confirm({
      title: this.i18n.t("common.delete"),
      message: this.i18n.t("storage.confirm.delete", undefined, { name: entry.name })
    });
    if (!confirmed) return;

    this.error = "";
    this.status = "";
    this.api.deleteStorageItem({ volumeId: this.volumeId, path: entry.path }).subscribe({
      next: () => {
        this.selectedPaths.delete(entry.path);
        this.status = this.i18n.t("storage.status.deleted");
        this.refresh();
      },
      error: (err: Error) => {
        this.error = err.message || this.i18n.t("errors.storage.deleteFailed");
      }
    });
  }

  async deleteSelected() {
    if (!this.volumeId || !this.selectedPaths.size) return;
    const confirmed = await this.dialog.confirm({
      title: this.i18n.t("common.delete"),
      message: this.i18n.t("storage.confirm.deleteSelected", undefined, { count: this.selectedPaths.size })
    });
    if (!confirmed) return;

    const selected = Array.from(this.selectedPaths);
    this.error = "";
    this.status = "";
    try {
      for (const itemPath of selected) {
        await firstValueFrom(this.api.deleteStorageItem({ volumeId: this.volumeId, path: itemPath }));
      }
      this.selectedPaths.clear();
      this.status = this.i18n.t("storage.status.deleted");
      this.refresh();
    } catch (err) {
      const error = err as Error;
      this.error = error.message || this.i18n.t("errors.storage.deleteFailed");
    }
  }

  openInPhotos(entry: StorageEntryDto) {
    if (!entry.photoId || !entry.driveFileId) return;
    this.router.navigate(["/photos"], { queryParams: { fileId: entry.driveFileId } });
  }

  openInDrive(entry: StorageEntryDto) {
    if (!entry.driveFileId) return;
    this.router.navigate(["/drive"], { queryParams: { select: entry.driveFileId } });
  }

  openShare(entry: StorageEntryDto) {
    if (!this.volumeId) return;
    this.api.ensureStorageTarget({ volumeId: this.volumeId, path: entry.path, type: entry.type }).subscribe({
      next: (resp) => {
        this.shareTargetType = resp.targetType as ShareTargetType;
        this.shareTargetId = resp.targetId;
        this.shareTargetName = resp.targetName;
        this.sharePanelOpen = true;
      },
      error: () => {
        this.error = this.i18n.t("errors.storage.shareFailed");
      }
    });
  }

  closeSharePanel() {
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
  }

  toggleMenu(entry: StorageEntryDto) {
    this.openMenuId = this.openMenuId === entry.path ? null : entry.path;
  }

  isImage(entry: StorageEntryDto) {
    const name = (entry.name || "").toLowerCase();
    return /\.(jpg|jpeg|png|webp|gif|bmp|tiff|heic|heif|avif)$/i.test(name);
  }

  typeLabel(entry: StorageEntryDto) {
    if (entry.type === "folder") return this.i18n.t("storage.item.folder");
    const name = entry.name || "";
    const dot = name.lastIndexOf(".");
    if (dot > 0 && dot < name.length - 1) {
      return name.slice(dot + 1).toUpperCase();
    }
    return this.i18n.t("storage.item.file");
  }

  formatSize(size?: number) {
    if (size === undefined || size === null) return this.i18n.t("common.na");
    if (size < 1024) return `${size} ${this.i18n.t("share.units.bytes")}`;
    const kb = size / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} ${this.i18n.t("share.units.kb")}`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} ${this.i18n.t("share.units.mb")}`;
    const gb = mb / 1024;
    return `${gb.toFixed(1)} ${this.i18n.t("share.units.gb")}`;
  }

  formatDiskSize(gb: number) {
    if (!Number.isFinite(gb)) return this.i18n.t("common.na");
    if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
    return `${gb.toFixed(1)} GB`;
  }

  saveProviderConfig() {
    this.persistProviderDrafts();
    this.status = this.i18n.t("storage.provider.status.saved");
    this.error = "";
  }

  testProviderConnection() {
    this.error = "";
    this.status = "";
    if (!this.providerConfigured) {
      this.error = this.i18n.t("storage.provider.status.unconfigured");
      return;
    }

    this.loadVolumes();
    const hasVolume = this.volumesForType.length > 0;
    this.status = hasVolume
      ? this.i18n.t("storage.provider.status.validated")
      : this.i18n.t("storage.provider.status.unavailable");
  }

  private parentPath(path: string) {
    const parts = path.split("/").filter(Boolean);
    parts.pop();
    return parts.join("/");
  }

  private moveEntryTo(from: string, to: string, errorKey: string) {
    if (!this.volumeId) return;
    this.error = "";
    this.status = "";
    this.api.moveStorageItem({ volumeId: this.volumeId, from, to }).subscribe({
      next: () => {
        if (this.selectedPaths.has(from)) {
          this.selectedPaths.delete(from);
          this.selectedPaths.add(to);
        }
        this.status = this.i18n.t("storage.status.moved");
        this.refresh();
      },
      error: (err: Error) => {
        this.error = err.message || this.i18n.t(errorKey);
      }
    });
  }

  private loadLocalDisks() {
    this.localDisksLoading = true;
    this.localDisks = [];
    this.localDisksWarnings = [];
    this.error = "";
    this.api.getMonitoringDisks().subscribe({
      next: (resp) => {
        this.localDisks = resp.items || [];
        this.localDisksWarnings = resp.warnings || [];
        this.localDisksLoading = false;
      },
      error: (err: Error) => {
        this.localDisksLoading = false;
        this.error = err.message || this.i18n.t("errors.storage.loadFailed");
      }
    });
  }

  private loadProviderDrafts() {
    try {
      const raw = localStorage.getItem("pc_storage_provider_drafts");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.nas) {
        this.nasDraft = { ...this.nasDraft, ...parsed.nas };
      }
      if (parsed?.ftp) {
        this.ftpDraft = { ...this.ftpDraft, ...parsed.ftp };
      }
    } catch {
      // ignore invalid local draft storage
    }
  }

  private persistProviderDrafts() {
    try {
      localStorage.setItem(
        "pc_storage_provider_drafts",
        JSON.stringify({ nas: this.nasDraft, ftp: this.ftpDraft })
      );
    } catch {
      // ignore storage write errors
    }
  }

  private uploadFiles(files: File[]) {
    if (!this.volumeId) return;
    if (!files.length) return;

    this.error = "";
    this.status = "";
    this.uploading = true;
    this.uploadProgress = 0;

    this.api.uploadStorageFiles(this.volumeId, files, this.currentPath || undefined).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress) {
          const total = event.total || 0;
          this.uploadProgress = total > 0 ? Math.round((event.loaded / total) * 100) : 0;
          this.status = this.i18n.t("storage.status.uploading", undefined, { progress: String(this.uploadProgress) });
          return;
        }

        if (event.type === HttpEventType.Response) {
          this.uploading = false;
          this.uploadProgress = 0;
          this.status = this.i18n.t("storage.status.uploaded");
          this.refresh();
        }
      },
      error: (err: Error) => {
        this.uploading = false;
        this.uploadProgress = 0;
        this.error = err.message || this.i18n.t("errors.storage.uploadFailed");
      }
    });
  }
}
