import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { ShareTargetType } from "personal-cloud-shared";
import { ApiService, StorageEntryDto, StorageVolumeDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { MenuComponent } from "../../core/ui/menu.component";
import { MenuItemComponent } from "../../core/ui/menu-item.component";
import { SharePanelComponent } from "../share-panel/share-panel.component";

type StorageType = "nas" | "ftp" | "local";

type Breadcrumb = {
  label: string;
  path: string | null;
};

@Component({
  selector: "app-storage-explorer",
  standalone: true,
  imports: [CommonModule, MenuComponent, MenuItemComponent, SharePanelComponent],
  templateUrl: "./storage-explorer.component.html",
  styleUrls: ["./storage-explorer.component.css"]
})
export class StorageExplorerComponent implements OnInit {
  loading = false;
  error = "";
  entries: StorageEntryDto[] = [];
  volumes: StorageVolumeDto[] = [];

  storageType: StorageType = "nas";
  volumeId: string | null = null;
  currentPath = "";
  openMenuId: string | null = null;

  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;

  constructor(
    private api: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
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
    if (this.volumeId) {
      this.loadEntries();
    } else {
      this.entries = [];
      this.loading = false;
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
    if (!this.volumeId) return;
    this.loadEntries();
  }

  get storageTypeLabel() {
    if (this.storageType === "ftp") return this.i18n.t("storage.type.ftp");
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
    const url = this.api.storageFileUrl(this.volumeId, entry.path);
    window.open(url, "_blank");
  }

  downloadEntry(entry: StorageEntryDto) {
    if (!this.volumeId) return;
    const url = this.api.storageFileUrl(this.volumeId, entry.path, true);
    window.location.href = url;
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
}
