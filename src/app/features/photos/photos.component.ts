import { CommonModule } from "@angular/common";
import { HttpEventType } from "@angular/common/http";
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { DriveFileDto, PhotoDto, ShareTargetType, UpdatePhotoRequestDto } from "personal-cloud-shared";
import * as L from "leaflet";
import { ApiService, type StorageVolumeDto } from "../../core/api/api.service";
import { EmptyStateComponent } from "../../core/ui/empty-state.component";
import { MenuComponent } from "../../core/ui/menu.component";
import { MenuItemComponent } from "../../core/ui/menu-item.component";
import { ProgressBarComponent } from "../../core/ui/progress-bar.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { formatDate, formatDateTime } from "../../core/utils/date.util";
import { assetIdFromPhoto } from "../../core/utils/asset.util";
import { I18nService } from "../../core/utils/i18n.service";
import { RawDevelopService } from "./raw-develop/raw-develop.service";
import { SharePanelComponent } from "../share-panel/share-panel.component";
import { isRawPhoto } from "./raw-develop/raw-develop.util";
import { AlbumsComponent } from "../albums/albums.component";

const RAW_EXTENSIONS = [
  "dng",
  "cr2",
  "cr3",
  "nef",
  "arw",
  "raf",
  "orf",
  "rw2",
  "pef",
  "srw",
  "3fr",
  "iiq"
];

type PhotoGroup = { label: string; items: PhotoDto[] };

type DiskGroup = {
  key: string;
  label: string;
  storageType?: "nas" | "ftp" | "local";
  items: PhotoDto[];
};

type MapLocationGroup = {
  key: string;
  lat: number;
  lon: number;
  items: PhotoDto[];
};

type WebkitEntryItem = DataTransferItem & {
  webkitGetAsEntry?: () => FileSystemEntry | null;
};

@Component({
  selector: "app-photos",
  standalone: true,
  imports: [CommonModule, FormsModule, EmptyStateComponent, MenuComponent, MenuItemComponent, ProgressBarComponent, SharePanelComponent, AlbumsComponent],
  templateUrl: "./photos.component.html",
  styleUrls: ["./photos.component.css"]
})
export class PhotosComponent implements OnInit, AfterViewInit, OnDestroy {
  tab: "photos" | "albums" | "map" = "photos";
  viewMode: "all" | "disk" = "all";

  photos: PhotoDto[] = [];
  filtered: PhotoDto[] = [];
  groups: PhotoGroup[] = [];
  diskGroups: DiskGroup[] = [];
  diskExpanded = new Set<string>();
  loading = false;
  errorFriendly = "";
  searchTerm = "";

  selectionMode = false;
  selected = new Set<string>();
  menuOpenId: string | null = null;

  viewerOpen = false;
  viewerIndex = 0;
  viewerInfoOpen = false;
  viewerZoom = 1;
  viewerRotation = 0;
  viewerPan = { x: 0, y: 0 };
  viewerDragging = false;
  viewerDragStart = { x: 0, y: 0 };
  editDescription = "";
  editLocationName = "";
  editLocationCity = "";
  editLocationCountry = "";
  editManualKeywords = "";
  editLat = "";
  editLng = "";
  editFavorite = false;
  editSaving = false;
  editStatus = "";

  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;

  confirmDeleteOpen = false;
  pendingDeleteIds: string[] = [];

  moveDialogOpen = false;
  moveFolders: DriveFileDto[] = [];
  moveLoading = false;
  pendingMoveIds: string[] = [];

  uploading = false;
  uploadProgress = 0;
  dragActive = false;
  importMenuOpen = false;
  volumes: StorageVolumeDto[] = [];
  selectedVolumeId: string | null = null;
  scanEnabled = false;
  scanLoading = false;
  scanStatus = "";

  mapError = "";
  mapDrawerOpen = false;
  mapDrawerTitle = "";
  mapDrawerPhotos: PhotoDto[] = [];

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;
  @ViewChild("folderInput") folderInput?: ElementRef<HTMLInputElement>;
  @ViewChild("mapEl") mapEl?: ElementRef<HTMLDivElement>;
  @ViewChild("viewerCanvas") viewerCanvas?: ElementRef<HTMLDivElement>;

  private thumbUrls = new Map<string, string>();
  private fileUrls = new Map<string, string>();
  private thumbLoading = new Set<string>();
  private fileLoading = new Set<string>();
  private thumbFailed = new Set<string>();
  private fileFailed = new Set<string>();
  private thumbRetryAfter = new Map<string, number>();
  private fileRetryAfter = new Map<string, number>();
  private thumbRetryTimers = new Map<string, number>();
  private fileRetryTimers = new Map<string, number>();
  private readonly mediaRetryDelayMs = 7000;
  private viewerNaturalSize: { width: number; height: number } | null = null;
  private viewerRenderSize: { width: number; height: number } | null = null;
  private viewerFitRaf: number | null = null;
  private viewerDecodeFallbackTriedForId: string | null = null;

  private map?: L.Map;
  private mapReady = false;
  private mapMarkers: L.Marker[] = [];
  private mapGroups: MapLocationGroup[] = [];

  constructor(
    private api: ApiService,
    private snack: SnackbarService,
    private raw: RawDevelopService,
    private router: Router,
    private route: ActivatedRoute,
    public i18n: I18nService
  ) {
    this.configureLeafletIcons();
  }

  ngOnInit(): void {
    this.loadVolumes();
    this.loadPhotos();
    this.restoreScanPreference();
    this.route.queryParams.subscribe((params) => {
      const fileId = params["fileId"];
      if (fileId) {
        const index = this.filtered.findIndex((p) => (p.fileId || p.id) === fileId);
        if (index >= 0) this.openViewerAt(index);
      }
    });
  }

  ngAfterViewInit(): void {
    if (this.tab === "map") {
      window.setTimeout(() => this.initMap(), 0);
    }
  }

  ngOnDestroy(): void {
    this.thumbUrls.forEach((url) => URL.revokeObjectURL(url));
    this.fileUrls.forEach((url) => URL.revokeObjectURL(url));
    this.thumbUrls.clear();
    this.fileUrls.clear();
    this.thumbRetryTimers.forEach((timer) => window.clearTimeout(timer));
    this.fileRetryTimers.forEach((timer) => window.clearTimeout(timer));
    this.thumbRetryTimers.clear();
    this.fileRetryTimers.clear();
    if (this.map) {
      this.map.remove();
    }
  }

  @HostListener("document:mousemove", ["$event"])
  onDocumentMouseMove(event: MouseEvent) {
    if (!this.viewerDragging || this.viewerZoom <= 1) return;
    const dx = event.clientX - this.viewerDragStart.x;
    const dy = event.clientY - this.viewerDragStart.y;
    this.viewerPan = { x: this.viewerPan.x + dx, y: this.viewerPan.y + dy };
    this.viewerDragStart = { x: event.clientX, y: event.clientY };
  }

  @HostListener("document:mouseup")
  onDocumentMouseUp() {
    this.viewerDragging = false;
  }

  @HostListener("window:keydown", ["$event"])
  onKeyDown(event: KeyboardEvent) {
    if (!this.viewerOpen) return;
    if (event.key === "Escape") {
      this.closeViewer();
      return;
    }
    if (event.key === "ArrowLeft") {
      this.prevPhoto();
      return;
    }
    if (event.key === "ArrowRight") {
      this.nextPhoto();
    }
  }

  @HostListener("window:resize")
  onWindowResize() {
    if (!this.viewerOpen) return;
    this.scheduleViewerFitRecompute();
  }

  loadPhotos() {
    this.loading = true;
    this.errorFriendly = "";
    this.api.getTimeline({ page: 1, pageSize: 200 }).subscribe({
      next: (resp) => {
        this.photos = resp.items || [];
        this.pruneUrls(new Set(this.photos.map((photo) => photo.id)));
        this.applyFilter();
        this.refreshMap();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.errorFriendly = this.i18n.t("photos.error.loadFailed");
      }
    });
  }

  applyFilter() {
    const term = this.searchTerm.trim().toLowerCase();
    this.filtered = term
      ? this.photos.filter((p, index) => this.photoSearchText(p, index).includes(term))
      : [...this.photos];
    this.buildGroups();
    this.buildDiskGroups();
    this.pruneSelection();
  }

  buildGroups() {
    const groups = new Map<string, PhotoDto[]>();
    this.filtered.forEach((photo) => {
      const label = this.dateLabel(this.photoDate(photo));
      const bucket = groups.get(label);
      if (bucket) bucket.push(photo);
      else groups.set(label, [photo]);
    });
    this.groups = Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
  }

  buildDiskGroups() {
    const groups = new Map<string, DiskGroup>();
    this.filtered.forEach((photo) => {
      const label = photo.diskLabel || this.i18n.t("photos.disk.unknown");
      const storageType = photo.storageType;
      const key = `${photo.diskId || "unknown"}:${storageType || "unknown"}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(photo);
      } else {
        groups.set(key, { key, label, storageType, items: [photo] });
      }
    });
    this.diskGroups = Array.from(groups.values()).sort((a, b) => a.label.localeCompare(b.label));
  }

  photoDate(photo: PhotoDto) {
    const source = photo.takenAt || photo.createdAt;
    if (!source) return null;
    const date = new Date(source);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  dateLabel(date: Date | null) {
    if (!date) return this.i18n.t("photos.date.none");
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diff = Math.round((start - dayStart) / (1000 * 60 * 60 * 24));
    if (diff === 0) return this.i18n.t("photos.date.today");
    if (diff === 1) return this.i18n.t("photos.date.yesterday");
    return formatDate(date);
  }

  photoLabel(photo: PhotoDto, index: number) {
    return photo.filename || photo.originalName || photo.title || `Photo ${index + 1}`;
  }

  tileAspectRatio(photo: PhotoDto): string {
    const width = Number(photo.width);
    const height = Number(photo.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      return `${width} / ${height}`;
    }
    return "1 / 1";
  }

  format(date?: string | Date | null) {
    return date ? formatDateTime(date) : "";
  }

  // Tabs
  setTab(tab: "photos" | "albums" | "map") {
    this.tab = tab;
    if (tab !== "photos") {
      this.selectionMode = false;
      this.clearSelection();
      this.viewerOpen = false;
      this.viewerInfoOpen = false;
    }
    if (tab === "map") {
      window.setTimeout(() => this.initMap(), 0);
    }
  }

  onViewModeChange(event: Event) {
    const value = (event.target as HTMLSelectElement | null)?.value as "all" | "disk" | undefined;
    if (value === "all" || value === "disk") {
      this.viewMode = value;
    }
  }

  toggleDiskGroup(group: DiskGroup) {
    if (this.diskExpanded.has(group.key)) {
      this.diskExpanded.delete(group.key);
    } else {
      this.diskExpanded.add(group.key);
    }
  }

  isDiskExpanded(group: DiskGroup) {
    return this.diskExpanded.has(group.key);
  }

  storageTypeLabel(type?: "nas" | "ftp" | "local") {
    if (!type) return this.i18n.t("photos.storage.unknown");
    if (type === "nas") return this.i18n.t("photos.storage.nas");
    if (type === "ftp") return this.i18n.t("photos.storage.ftp");
    if (type === "local") return this.i18n.t("photos.storage.local");
    return this.i18n.t("photos.storage.unknown");
  }

  storageBadge(photo: PhotoDto) {
    if (photo.storageType) return this.storageTypeLabel(photo.storageType);
    return this.i18n.t("photos.badge.drive");
  }

  // Selection
  toggleSelectionMode() {
    this.selectionMode = !this.selectionMode;
    if (!this.selectionMode) this.clearSelection();
  }

  toggleSelect(id: string) {
    if (this.selected.has(id)) this.selected.delete(id);
    else this.selected.add(id);
  }

  hasSelection() {
    return this.selected.size > 0;
  }

  clearSelection() {
    this.selected.clear();
  }

  pruneSelection() {
    const ids = new Set(this.filtered.map((p) => p.id));
    Array.from(this.selected).forEach((id) => {
      if (!ids.has(id)) this.selected.delete(id);
    });
  }

  // Upload
  openImportMenu() {
    this.importMenuOpen = !this.importMenuOpen;
  }

  openFilePicker(type: "files" | "folder") {
    this.importMenuOpen = false;
    if (type === "files" && this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = "";
      this.fileInput.nativeElement.click();
    }
    if (type === "folder" && this.folderInput?.nativeElement) {
      this.folderInput.nativeElement.value = "";
      this.folderInput.nativeElement.click();
    }
  }

  onFilesPicked(files: FileList | File[] | null) {
    if (!files || !files.length) return;
    this.uploadFiles(Array.from(files));
  }

  async onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive = false;
    const files = await this.extractFilesFromDataTransfer(event.dataTransfer);
    if (files.length) this.uploadFiles(files);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive = false;
  }

  private uploadFiles(files: File[]) {
    if (!files.length) return;
    this.uploading = true;
    this.uploadProgress = 0;
    this.api.uploadPhotos(files, this.selectedVolumeId).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress = Math.round((100 * event.loaded) / event.total);
        }
        if (event.type === HttpEventType.Response) {
          this.uploading = false;
          this.uploadProgress = 0;
          this.loadPhotos();
          this.snack.show(this.i18n.t("photos.status.importDone", undefined, { count: files.length }), "success");
        }
      },
      error: () => {
        this.uploading = false;
        this.uploadProgress = 0;
        this.snack.show(this.i18n.t("photos.error.importFailed"), "error");
      }
    });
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
        localStorage.setItem("photosVolume", this.selectedVolumeId);
      } else {
        localStorage.removeItem("photosVolume");
      }
    } catch {
      // ignore
    }
  }

  private restoreVolumeSelection() {
    if (typeof window === "undefined") return;
    if (!this.volumes.length) return;
    try {
      const stored = localStorage.getItem("photosVolume");
      if (!stored) return;
      const exists = this.volumes.some((volume) => volume.id === stored);
      if (exists) {
        this.selectedVolumeId = stored;
      }
    } catch {
      // ignore
    }
  }

  private restoreScanPreference() {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem("photosScanEnabled");
      this.scanEnabled = stored === "true";
      if (this.scanEnabled) {
        this.runScan();
      }
    } catch {
      // ignore
    }
  }

  toggleScan(event: Event) {
    const checked = (event.target as HTMLInputElement | null)?.checked ?? false;
    this.scanEnabled = checked;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("photosScanEnabled", String(this.scanEnabled));
      } catch {
        // ignore
      }
    }
    if (this.scanEnabled) {
      this.runScan();
    } else {
      this.scanStatus = this.i18n.t("photos.scan.disabled");
    }
  }

  runScan() {
    if (this.scanLoading) return;
    this.scanLoading = true;
    this.scanStatus = this.i18n.t("photos.scan.running");
    this.api.scanPhotos().subscribe({
      next: (result) => {
        this.scanLoading = false;
        this.scanStatus = this.i18n.t("photos.scan.done", undefined, {
          scanned: result.scanned,
          added: result.added,
          skipped: result.skipped
        });
        if (result.added > 0) {
          this.loadPhotos();
        }
      },
      error: () => {
        this.scanLoading = false;
        this.scanStatus = this.i18n.t("photos.scan.failed");
        this.snack.show(this.scanStatus, "error");
      }
    });
  }

  private async extractFilesFromDataTransfer(dt: DataTransfer | null): Promise<File[]> {
    if (!dt) return [];
    const items = Array.from(dt.items || []) as WebkitEntryItem[];
    const useEntries = items.some((item) => typeof item.webkitGetAsEntry === "function");
    if (!useEntries) return Array.from(dt.files || []);

    const files: File[] = [];
    const tasks = items
      .map((item) => item.webkitGetAsEntry?.())
      .filter((entry): entry is FileSystemEntry => Boolean(entry))
      .map((entry) => this.walkEntry(entry, files));
    await Promise.all(tasks);
    return files;
  }

  private async walkEntry(entry: FileSystemEntry, files: File[]): Promise<void> {
    if (!entry) return;
    if (entry.isFile && "file" in entry) {
      await new Promise<void>((resolve) => {
        (entry as FileSystemFileEntry).file((file: File) => {
          files.push(file);
          resolve();
        });
      });
      return;
    }
    if (entry.isDirectory && "createReader" in entry) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      const entries = await this.readAllEntries(reader);
      await Promise.all(entries.map((child) => this.walkEntry(child, files)));
    }
  }

  private readAllEntries(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
    return new Promise((resolve) => {
      const entries: FileSystemEntry[] = [];
      const readBatch = () => {
        reader.readEntries((batch: FileSystemEntry[]) => {
          if (!batch.length) return resolve(entries);
          entries.push(...batch);
          readBatch();
        });
      };
      readBatch();
    });
  }

  // Thumbnails
  thumbUrlFor(photo: PhotoDto) {
    const cached = this.thumbUrls.get(photo.id);
    if (cached) return cached;
    if (this.thumbLoading.has(photo.id)) return "";
    const retryAt = this.thumbRetryAfter.get(photo.id) ?? 0;
    if (retryAt > Date.now()) return "";
    this.thumbFailed.delete(photo.id);
    this.thumbRetryAfter.delete(photo.id);
    this.ensureThumbnail(photo);
    return "";
  }

  fileUrlFor(photo: PhotoDto) {
    const cached = this.fileUrls.get(photo.id);
    if (cached) return cached;
    if (this.fileLoading.has(photo.id)) return "";
    const retryAt = this.fileRetryAfter.get(photo.id) ?? 0;
    if (retryAt > Date.now()) return "";
    this.fileFailed.delete(photo.id);
    this.fileRetryAfter.delete(photo.id);
    this.ensureFile(photo);
    return "";
  }

  // Viewer
  onTileClick(photo: PhotoDto, event: MouseEvent) {
    if (this.selectionMode) {
      event.preventDefault();
      this.toggleSelect(photo.id);
      return;
    }
    const index = this.filtered.findIndex((p) => p.id === photo.id);
    if (index >= 0) this.openViewerAt(index);
  }

  openViewerAt(index: number) {
    if (index < 0 || index >= this.filtered.length) return;
    this.viewerIndex = index;
    this.viewerOpen = true;
    this.viewerInfoOpen = false;
    this.resetViewState();
    const current = this.activePhoto;
    if (current) {
      this.ensureFile(current);
      this.syncEditor(current);
    }
    this.scheduleViewerFitRecompute();
  }

  openViewerFromMap(photo: PhotoDto) {
    const index = this.filtered.findIndex((p) => p.id === photo.id);
    if (index >= 0) this.openViewerAt(index);
  }

  openViewerById(photoId: string) {
    const index = this.filtered.findIndex((p) => p.id === photoId);
    if (index >= 0) this.openViewerAt(index);
  }

  closeViewer() {
    this.viewerOpen = false;
    this.viewerInfoOpen = false;
    this.viewerDragging = false;
    this.viewerNaturalSize = null;
    this.viewerRenderSize = null;
    this.viewerDecodeFallbackTriedForId = null;
    if (this.viewerFitRaf !== null) {
      window.cancelAnimationFrame(this.viewerFitRaf);
      this.viewerFitRaf = null;
    }
  }

  get activePhoto(): PhotoDto | null {
    return this.filtered[this.viewerIndex] || null;
  }

  prevPhoto() {
    if (!this.filtered.length) return;
    this.viewerIndex = (this.viewerIndex - 1 + this.filtered.length) % this.filtered.length;
    this.resetViewState();
    const current = this.activePhoto;
    if (current) {
      this.ensureFile(current);
      this.syncEditor(current);
    }
    this.scheduleViewerFitRecompute();
  }

  nextPhoto() {
    if (!this.filtered.length) return;
    this.viewerIndex = (this.viewerIndex + 1) % this.filtered.length;
    this.resetViewState();
    const current = this.activePhoto;
    if (current) {
      this.ensureFile(current);
      this.syncEditor(current);
    }
    this.scheduleViewerFitRecompute();
  }

  toggleViewerInfo() {
    this.viewerInfoOpen = !this.viewerInfoOpen;
    const current = this.activePhoto;
    if (this.viewerInfoOpen && current) {
      this.syncEditor(current);
    }
    this.scheduleViewerFitRecompute();
  }

  startPan(event: MouseEvent) {
    if (this.viewerZoom <= 1) return;
    this.viewerDragging = true;
    this.viewerDragStart = { x: event.clientX, y: event.clientY };
  }

  onViewerDoubleClick() {
    if (this.viewerZoom > 1) this.resetZoom();
    else this.setZoom(2);
  }

  zoomIn() {
    this.setZoom(this.viewerZoom + 0.25);
  }

  zoomOut() {
    this.setZoom(this.viewerZoom - 0.25);
  }

  rotateLeft() {
    this.viewerRotation = ((this.viewerRotation - 90) % 360 + 360) % 360;
    this.viewerPan = { x: 0, y: 0 };
    this.scheduleViewerFitRecompute();
  }

  rotateRight() {
    this.viewerRotation = (this.viewerRotation + 90) % 360;
    this.viewerPan = { x: 0, y: 0 };
    this.scheduleViewerFitRecompute();
  }

  resetRotation() {
    this.viewerRotation = 0;
    this.viewerPan = { x: 0, y: 0 };
    this.scheduleViewerFitRecompute();
  }

  onViewerImageLoad(event: Event) {
    const image = event.target as HTMLImageElement | null;
    if (!image) return;
    if (!Number.isFinite(image.naturalWidth) || !Number.isFinite(image.naturalHeight) || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
      this.onViewerImageError();
      return;
    }
    this.viewerNaturalSize = { width: image.naturalWidth, height: image.naturalHeight };
    this.viewerDecodeFallbackTriedForId = null;
    this.scheduleViewerFitRecompute();
  }

  onViewerImageError() {
    const current = this.activePhoto;
    if (!current) return;
    const brokenUrl = this.fileUrls.get(current.id);
    if (brokenUrl) {
      URL.revokeObjectURL(brokenUrl);
      this.fileUrls.delete(current.id);
    }
    if (this.viewerDecodeFallbackTriedForId === current.id) {
      this.handleFileLoadFailed(current.id);
      return;
    }
    this.viewerDecodeFallbackTriedForId = current.id;
    this.fileLoading.add(current.id);
    this.fileFailed.delete(current.id);
    this.fileRetryAfter.delete(current.id);
    this.clearFileRetryTimer(current.id);
    if (this.isRaw(current)) {
      this.raw.renderPreview(current.id).subscribe({
        next: (blob) => this.handleFileLoaded(current.id, blob),
        error: () => {
          this.api.getPhotoThumbnail(current.id).subscribe({
            next: (blob) => this.handleFileLoaded(current.id, blob),
            error: () => this.handleFileLoadFailed(current.id)
          });
        }
      });
      return;
    }
    this.api.getPhotoFile(current.id).subscribe({
      next: (blob) => this.handleFileLoaded(current.id, blob),
      error: () => this.handleFileLoadFailed(current.id)
    });
  }

  isViewerPortrait(): boolean {
    return this.getViewerOrientation() === "portrait";
  }

  isViewerLandscape(): boolean {
    return this.getViewerOrientation() === "landscape";
  }

  isViewerSquare(): boolean {
    return this.getViewerOrientation() === "square";
  }

  setZoom(value: number) {
    this.viewerZoom = Math.min(4, Math.max(1, Number(value.toFixed(2))));
    if (this.viewerZoom === 1) {
      this.viewerPan = { x: 0, y: 0 };
      this.viewerDragging = false;
    }
  }

  resetZoom() {
    this.viewerZoom = 1;
    this.viewerPan = { x: 0, y: 0 };
    this.viewerDragging = false;
  }

  viewerTransform() {
    return {
      transform: `translate(${this.viewerPan.x}px, ${this.viewerPan.y}px) scale(${this.viewerZoom}) rotate(${this.viewerRotation}deg)`
    };
  }

  viewerImageStyle() {
    return this.viewerTransform();
  }

  // Map
  initMap() {
    if (this.mapReady || !this.mapEl?.nativeElement) return;
    this.mapReady = true;
    this.map = L.map(this.mapEl.nativeElement, {
      zoomControl: true,
      center: [48.8566, 2.3522],
      zoom: 5
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap"
    }).addTo(this.map);
    this.refreshMap();
  }

  refreshMap() {
    if (!this.mapReady || !this.map) return;
    this.clearMapMarkers();
    this.mapGroups = this.buildLocationGroups();
    if (!this.mapGroups.length) return;
    this.mapGroups.forEach((group) => {
      const marker = L.marker([group.lat, group.lon]);
      marker.on("click", () => this.openMapDrawer(group));
      marker.addTo(this.map!);
      this.mapMarkers.push(marker);
    });
    const bounds = L.latLngBounds(this.mapGroups.map((g) => [g.lat, g.lon] as [number, number]));
    this.map.fitBounds(bounds.pad(0.2));
    window.setTimeout(() => this.map?.invalidateSize(), 0);
  }

  hasGeoPhotos(): boolean {
    return this.buildLocationGroups().length > 0;
  }

  openMapDrawer(group: MapLocationGroup) {
    this.mapDrawerPhotos = group.items;
    this.mapDrawerTitle = `${group.items.length} photo(s)`;
    this.mapDrawerOpen = true;
  }

  closeMapDrawer() {
    this.mapDrawerOpen = false;
    this.mapDrawerPhotos = [];
  }

  private buildLocationGroups(): MapLocationGroup[] {
    const groups = new Map<string, MapLocationGroup>();
    this.photos.forEach((photo) => {
      const gps = this.getExifGps(photo);
      const lat = Number(photo.locationLat ?? gps?.lat);
      const lon = Number(photo.locationLng ?? gps?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      const key = `${lat.toFixed(4)}:${lon.toFixed(4)}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(photo);
      } else {
        groups.set(key, { key, lat, lon, items: [photo] });
      }
    });
    return Array.from(groups.values());
  }

  private clearMapMarkers() {
    this.mapMarkers.forEach((marker) => marker.remove());
    this.mapMarkers = [];
  }

  private configureLeafletIcons() {
    const iconRetina = new URL("leaflet/dist/images/marker-icon-2x.png", import.meta.url).toString();
    const icon = new URL("leaflet/dist/images/marker-icon.png", import.meta.url).toString();
    const shadow = new URL("leaflet/dist/images/marker-shadow.png", import.meta.url).toString();
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: iconRetina,
      iconUrl: icon,
      shadowUrl: shadow
    });
  }

  // Viewer actions
  download(photo: PhotoDto) {
    this.api.downloadPhoto(photo.id).subscribe({
      next: (resp) => {
        const blob = resp.body as Blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = this.photoLabel(photo, 0);
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.snack.show(this.i18n.t("photos.error.downloadFailed"), "error")
    });
  }

  downloadSelected() {
    this.filtered.filter((p) => this.selected.has(p.id)).forEach((p) => this.download(p));
  }

  openShare(ids: string[]) {
    if (!ids.length) return;
    const photo = this.photos.find((p) => p.id === ids[0]);
    this.shareTargetType = "image";
    this.shareTargetId = ids[0];
    this.shareTargetName = photo?.originalName || photo?.filename || photo?.id || "";
    this.sharePanelOpen = true;
  }

  closeSharePanel() {
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
  }

  openDeleteDialog(ids: string[]) {
    this.pendingDeleteIds = ids;
    this.confirmDeleteOpen = true;
  }

  closeDeleteDialog() {
    this.pendingDeleteIds = [];
    this.confirmDeleteOpen = false;
  }

  confirmDelete() {
    const ids = [...this.pendingDeleteIds];
    this.closeDeleteDialog();
    ids.forEach((id) => {
      this.api.deletePhoto(id).subscribe({
        next: () => this.loadPhotos(),
        error: () => this.snack.show(this.i18n.t("photos.error.deleteFailed"), "error")
      });
    });
  }

  // Drive linkage
  openInDrive(photo: PhotoDto) {
    const fileId = assetIdFromPhoto(photo);
    this.router.navigate(["/drive"], { queryParams: { select: fileId } });
  }

  openMoveDialog(ids: string[]) {
    this.pendingMoveIds = ids;
    this.moveDialogOpen = true;
    this.moveLoading = true;
    this.api.listFolders().subscribe({
      next: (resp) => {
        this.moveFolders = resp.items || [];
        this.moveLoading = false;
      },
      error: () => {
        this.moveLoading = false;
        this.snack.show(this.i18n.t("photos.error.foldersLoadFailed"), "error");
      }
    });
  }

  closeMoveDialog() {
    this.moveDialogOpen = false;
    this.pendingMoveIds = [];
  }

  moveToFolder(folderId: string | null) {
    const ids = [...this.pendingMoveIds];
    this.closeMoveDialog();
    ids.forEach((id) => {
      const photo = this.photos.find((p) => p.id === id);
      if (!photo) return;
      const fileId = assetIdFromPhoto(photo);
      this.api.moveFile(fileId, folderId).subscribe({
        next: () => this.loadPhotos(),
        error: () => this.snack.show(this.i18n.t("photos.error.moveFailed"), "error")
      });
    });
  }

  // RAW
  isRaw(photo: PhotoDto) {
    return isRawPhoto(photo);
  }

  openRawDevelop(photo: PhotoDto) {
    this.router.navigate(["/photos", photo.id, "raw"]);
  }

  hasRawPreset() {
    return this.raw.hasPreset();
  }

  copyRawSettings(photo: PhotoDto) {
    const settings = this.raw.getSettings(photo.id);
    this.raw.setPreset(settings);
    this.snack.show(this.i18n.t("photos.status.rawCopied"), "success");
  }

  resetRaw(photo: PhotoDto) {
    this.raw.resetSettings(photo.id);
    this.snack.show(this.i18n.t("photos.status.rawReset"), "success");
  }

  // Favorite
  toggleFavorite(photo: PhotoDto) {
    this.api.updatePhoto(photo.id, { isFavorite: !photo.isFavorite }).subscribe({
      next: (updated) => {
        photo.isFavorite = updated.isFavorite;
        if (this.activePhoto?.id === photo.id) {
          this.editFavorite = !!updated.isFavorite;
        }
      },
      error: () => this.snack.show(this.i18n.t("photos.error.updateFailed"), "error")
    });
  }

  useCurrentLocation() {
    if (!navigator.geolocation) {
      this.editStatus = this.i18n.t("photos.status.geoUnavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.editLat = pos.coords.latitude.toFixed(6);
        this.editLng = pos.coords.longitude.toFixed(6);
        if (!this.editLocationName) {
          this.editLocationName = this.i18n.t("photos.location.current");
        }
      },
      () => {
        this.editStatus = this.i18n.t("photos.status.geoDenied");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  clearLocation() {
    this.editLocationName = "";
    this.editLocationCity = "";
    this.editLocationCountry = "";
    this.editLat = "";
    this.editLng = "";
  }

  savePhotoEdits(photo: PhotoDto) {
    const description = this.editDescription.trim();
    const locationName = this.editLocationName.trim();
    const locationCity = this.editLocationCity.trim();
    const locationCountry = this.editLocationCountry.trim();
    const manualKeywords = this.parseManualKeywords(this.editManualKeywords);
    const latValue = this.editLat.trim();
    const lngValue = this.editLng.trim();
    if ((latValue && !lngValue) || (!latValue && lngValue)) {
      this.editStatus = this.i18n.t("photos.status.coordsRequired");
      return;
    }
    const lat = latValue ? Number(latValue) : null;
    const lng = lngValue ? Number(lngValue) : null;
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    if ((latValue || lngValue) && !hasCoords) {
      this.editStatus = this.i18n.t("photos.status.coordsInvalid");
      return;
    }
    const payload: UpdatePhotoRequestDto = {
      description,
      locationName,
      locationCity,
      locationCountry,
      locationLat: hasCoords ? lat : null,
      locationLng: hasCoords ? lng : null,
      manualKeywords,
      isFavorite: this.editFavorite
    };
    this.editSaving = true;
    this.editStatus = "";
    this.api.updatePhoto(photo.id, payload).subscribe({
      next: (updated) => this.handlePhotoEditsSaved(photo, updated, false),
      error: (error) => {
        if (this.shouldRetryLegacyPhotoUpdate(error)) {
          const legacyPayload = this.toLegacyPhotoUpdatePayload(payload);
          this.api.updatePhoto(photo.id, legacyPayload).subscribe({
            next: (updated) => this.handlePhotoEditsSaved(photo, updated, true),
            error: (legacyError) => this.handlePhotoEditsError(legacyError)
          });
          return;
        }
        this.handlePhotoEditsError(error);
      }
    });
  }

  // Helpers
  getExifValue(photo: PhotoDto, key: string): string {
    const exif = photo.exif || {};
    const value = (exif as Record<string, JsonValue>)[key];
    if (value === undefined || value === null) return "";
    return String(value);
  }

  getGps(photo: PhotoDto): string {
    const gps = this.getExifGps(photo);
    const lat = photo.locationLat ?? gps?.lat;
    const lon = photo.locationLng ?? gps?.lon;
    if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return "";
    return `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`;
  }

  hasGps(photo: PhotoDto): boolean {
    return Boolean(this.getGps(photo));
  }

  rawBadge(photo: PhotoDto): boolean {
    return this.isRaw(photo);
  }

  private syncEditor(photo: PhotoDto) {
    this.editDescription = photo.description || "";
    this.editLocationName = photo.locationName || "";
    this.editLocationCity = photo.locationCity || "";
    this.editLocationCountry = photo.locationCountry || "";
    this.editManualKeywords = (photo.manualKeywords || []).join(", ");
    this.editLat = photo.locationLat !== undefined && photo.locationLat !== null ? String(photo.locationLat) : "";
    this.editLng = photo.locationLng !== undefined && photo.locationLng !== null ? String(photo.locationLng) : "";
    this.editFavorite = !!photo.isFavorite;
  }

  private parseManualKeywords(input: string): string[] {
    const seen = new Set<string>();
    const keywords: string[] = [];
    input
      .split(/[,\n;]+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((part) => {
        const key = part.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        keywords.push(part);
      });
    return keywords.slice(0, 30);
  }

  private photoSearchText(photo: PhotoDto, index: number): string {
    return [
      this.photoLabel(photo, index),
      photo.description || "",
      photo.locationName || "",
      photo.locationCity || "",
      photo.locationCountry || "",
      (photo.manualKeywords || []).join(" ")
    ]
      .join(" ")
      .toLowerCase();
  }

  private getExifGps(photo: PhotoDto): { lat?: number; lon?: number } | null {
    const exif = photo.exif;
    if (!exif || typeof exif !== "object") return null;
    const gps = (exif as Record<string, JsonValue>)["gps"];
    if (!gps || typeof gps !== "object") return null;
    const lat = Number((gps as Record<string, JsonValue>)["lat"]);
    const lon = Number((gps as Record<string, JsonValue>)["lon"]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon };
  }

  private resetViewState() {
    this.resetZoom();
    this.resetRotation();
    this.viewerNaturalSize = null;
    this.viewerRenderSize = null;
  }

  private scheduleViewerFitRecompute() {
    if (typeof window === "undefined") return;
    if (!this.viewerOpen) return;
    if (this.viewerFitRaf !== null) {
      window.cancelAnimationFrame(this.viewerFitRaf);
    }
    this.viewerFitRaf = window.requestAnimationFrame(() => {
      this.viewerFitRaf = null;
      this.recomputeViewerFitScale();
    });
  }

  private recomputeViewerFitScale() {
    const canvas = this.viewerCanvas?.nativeElement;
    const current = this.activePhoto;
    if (!canvas || !current) {
      this.viewerRenderSize = null;
      return;
    }
    const dims = this.getViewerDimensions(current);
    if (!dims) {
      this.viewerRenderSize = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (!(rect.width > 0) || !(rect.height > 0)) {
      this.viewerRenderSize = null;
      return;
    }
    const quarterTurn = this.viewerRotation % 180 !== 0;
    const sourceWidth = dims.width;
    const sourceHeight = dims.height;
    if (!(sourceWidth > 0) || !(sourceHeight > 0)) {
      this.viewerRenderSize = null;
      return;
    }
    const cs = window.getComputedStyle(canvas);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const availW = rect.width - padX;
    const availH = rect.height - padY;
    const fit = quarterTurn
      ? Math.min(availW / sourceHeight, availH / sourceWidth)
      : Math.min(availW / sourceWidth, availH / sourceHeight);
    if (!Number.isFinite(fit) || fit <= 0) {
      this.viewerRenderSize = null;
      return;
    }
    this.viewerRenderSize = {
      width: Math.max(1, Math.floor(sourceWidth * fit)),
      height: Math.max(1, Math.floor(sourceHeight * fit))
    };
  }

  private handlePhotoEditsSaved(photo: PhotoDto, updated: PhotoDto, usedLegacyFallback: boolean) {
    Object.assign(photo, updated);
    this.editSaving = false;
    this.editStatus = usedLegacyFallback ? this.i18n.t("photos.status.savedLegacy") : this.i18n.t("photos.status.saved");
    this.syncEditor(photo);
    this.refreshMap();
    setTimeout(() => (this.editStatus = ""), 2800);
  }

  private handlePhotoEditsError(error: JsonValue) {
    this.editSaving = false;
    this.editStatus = this.extractPhotoUpdateError(error);
  }

  private shouldRetryLegacyPhotoUpdate(error: JsonValue): boolean {
    const message = this.extractPhotoUpdateError(error).toLowerCase();
    return (
      message.includes("locationcity") ||
      message.includes("locationcountry") ||
      message.includes("manualkeywords")
    );
  }

  private toLegacyPhotoUpdatePayload(payload: UpdatePhotoRequestDto): UpdatePhotoRequestDto {
    return {
      description: payload.description,
      locationName: payload.locationName,
      locationLat: payload.locationLat,
      locationLng: payload.locationLng,
      locationPlaceId: payload.locationPlaceId,
      isFavorite: payload.isFavorite
    };
  }

  private extractPhotoUpdateError(error: JsonValue): string {
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }
    return this.i18n.t("photos.error.updateFailed");
  }

  private getViewerOrientation(): "portrait" | "landscape" | "square" {
    const current = this.activePhoto;
    if (!current) return "landscape";
    const dimensions = this.getViewerDimensions(current);
    if (!dimensions) return "landscape";
    const ratio = dimensions.width / dimensions.height;
    if (ratio < 0.92) return "portrait";
    if (ratio > 1.08) return "landscape";
    return "square";
  }

  private getViewerDimensions(photo: PhotoDto): { width: number; height: number } | null {
    if (this.viewerNaturalSize && this.viewerNaturalSize.width > 0 && this.viewerNaturalSize.height > 0) {
      return this.viewerNaturalSize;
    }
    const width = Number(photo.width);
    const height = Number(photo.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      return { width, height };
    }
    return null;
  }

  private ensureThumbnail(photo: PhotoDto) {
    if (this.thumbLoading.has(photo.id) || this.thumbUrls.has(photo.id)) return;
    this.thumbLoading.add(photo.id);
    this.api.getPhotoThumbnail(photo.id).subscribe({
      next: (blob) => this.handleThumbLoaded(photo.id, blob),
      error: () => {
        if (this.isRaw(photo)) {
          this.raw.renderPreview(photo.id).subscribe({
            next: (blob) => this.handleThumbLoaded(photo.id, blob),
            error: () => this.handleThumbLoadFailed(photo.id)
          });
          return;
        }
        this.handleThumbLoadFailed(photo.id);
      }
    });
  }

  private ensureFile(photo: PhotoDto) {
    if (this.fileLoading.has(photo.id) || this.fileUrls.has(photo.id)) return;
    this.fileLoading.add(photo.id);
    if (this.isRaw(photo)) {
      this.raw.renderPreview(photo.id).subscribe({
        next: (blob) => this.handleFileLoaded(photo.id, blob),
        error: () => {
          this.api.getPhotoThumbnail(photo.id).subscribe({
            next: (blob) => this.handleFileLoaded(photo.id, blob),
            error: () => this.handleFileLoadFailed(photo.id)
          });
        }
      });
      return;
    }
    this.api.getPhotoFile(photo.id).subscribe({
      next: (blob) => this.handleFileLoaded(photo.id, blob),
      error: () => this.handleFileLoadFailed(photo.id)
    });
  }

  private handleThumbLoaded(photoId: string, blob: Blob) {
    const url = URL.createObjectURL(blob);
    const oldUrl = this.thumbUrls.get(photoId);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    this.thumbUrls.set(photoId, url);
    this.thumbLoading.delete(photoId);
    this.thumbFailed.delete(photoId);
    this.thumbRetryAfter.delete(photoId);
    this.clearThumbRetryTimer(photoId);
  }

  private handleThumbLoadFailed(photoId: string) {
    this.thumbLoading.delete(photoId);
    this.thumbFailed.add(photoId);
    this.thumbRetryAfter.set(photoId, Date.now() + this.mediaRetryDelayMs);
    this.scheduleThumbRetry(photoId);
  }

  private async prepareViewerBlob(photoId: string, blob: Blob): Promise<Blob | null> {
    if (!blob || blob.size <= 0) return null;
    const normalizedType = this.inferViewerMimeType(photoId, blob.type);
    const normalizedBlob = normalizedType ? new Blob([blob], { type: normalizedType }) : blob;
    const isDecodable = await this.canDecodeImageBlob(normalizedBlob);
    return isDecodable ? normalizedBlob : null;
  }

  private inferViewerMimeType(photoId: string, blobType: string): string | null {
    const knownBlobType = (blobType || "").trim().toLowerCase();
    if (knownBlobType.startsWith("image/")) return null;

    const photo = this.photos.find((item) => item.id === photoId) ?? this.filtered.find((item) => item.id === photoId);
    const declaredMime = (photo?.mimeType || "").trim().toLowerCase();
    if (declaredMime.startsWith("image/")) return declaredMime;

    const filename = (photo?.originalName || photo?.filename || "").trim().toLowerCase();
    const dotIndex = filename.lastIndexOf(".");
    const ext = dotIndex >= 0 ? filename.slice(dotIndex + 1) : "";
    switch (ext) {
      case "jpg":
      case "jpeg":
        return "image/jpeg";
      case "png":
        return "image/png";
      case "webp":
        return "image/webp";
      case "gif":
        return "image/gif";
      case "bmp":
        return "image/bmp";
      case "tif":
      case "tiff":
        return "image/tiff";
      case "avif":
        return "image/avif";
      case "heic":
      case "heif":
        return "image/heic";
      default:
        return null;
    }
  }

  private async canDecodeImageBlob(blob: Blob): Promise<boolean> {
    if (!blob || blob.size <= 0) return false;
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(blob);
        const ok = bitmap.width > 0 && bitmap.height > 0;
        bitmap.close();
        if (ok) return true;
      } catch {
        // Fall back to Image decode path below.
      }
    }
    return new Promise<boolean>((resolve) => {
      const tempUrl = URL.createObjectURL(blob);
      const image = new Image();
      const cleanup = (ok: boolean) => {
        URL.revokeObjectURL(tempUrl);
        image.onload = null;
        image.onerror = null;
        resolve(ok);
      };
      image.onload = () => cleanup(image.naturalWidth > 0 && image.naturalHeight > 0);
      image.onerror = () => cleanup(false);
      image.src = tempUrl;
    });
  }

  private handleFileLoaded(photoId: string, blob: Blob) {
    if (!blob || blob.size <= 0) {
      this.handleFileLoadFailed(photoId);
      return;
    }
    this.prepareViewerBlob(photoId, blob)
      .then((preparedBlob) => {
        if (!preparedBlob) {
          this.handleFileLoadFailed(photoId);
          return;
        }
        const url = URL.createObjectURL(preparedBlob);
        const oldUrl = this.fileUrls.get(photoId);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        this.fileUrls.set(photoId, url);
        this.fileLoading.delete(photoId);
        this.fileFailed.delete(photoId);
        this.fileRetryAfter.delete(photoId);
        this.clearFileRetryTimer(photoId);
      })
      .catch(() => this.handleFileLoadFailed(photoId));
  }

  private handleFileLoadFailed(photoId: string) {
    this.fileLoading.delete(photoId);
    this.fileFailed.add(photoId);
    this.fileRetryAfter.set(photoId, Date.now() + this.mediaRetryDelayMs);
    this.scheduleFileRetry(photoId);
  }

  private pruneUrls(validIds: Set<string>) {
    Array.from(this.thumbUrls.keys()).forEach((id) => {
      if (!validIds.has(id)) {
        const url = this.thumbUrls.get(id);
        if (url) URL.revokeObjectURL(url);
        this.thumbUrls.delete(id);
      }
    });
    Array.from(this.fileUrls.keys()).forEach((id) => {
      if (!validIds.has(id)) {
        const url = this.fileUrls.get(id);
        if (url) URL.revokeObjectURL(url);
        this.fileUrls.delete(id);
      }
    });
    Array.from(this.thumbFailed).forEach((id) => {
      if (!validIds.has(id)) this.thumbFailed.delete(id);
    });
    Array.from(this.fileFailed).forEach((id) => {
      if (!validIds.has(id)) this.fileFailed.delete(id);
    });
    Array.from(this.thumbRetryAfter.keys()).forEach((id) => {
      if (!validIds.has(id)) {
        this.thumbRetryAfter.delete(id);
        this.clearThumbRetryTimer(id);
      }
    });
    Array.from(this.fileRetryAfter.keys()).forEach((id) => {
      if (!validIds.has(id)) {
        this.fileRetryAfter.delete(id);
        this.clearFileRetryTimer(id);
      }
    });
  }

  private scheduleThumbRetry(id: string) {
    if (this.thumbRetryTimers.has(id)) return;
    const timer = window.setTimeout(() => {
      this.thumbRetryTimers.delete(id);
      const photo = this.photos.find((item) => item.id === id);
      if (!photo) return;
      if (this.thumbUrls.has(id) || this.thumbLoading.has(id)) return;
      this.thumbFailed.delete(id);
      this.thumbRetryAfter.delete(id);
      this.ensureThumbnail(photo);
    }, this.mediaRetryDelayMs);
    this.thumbRetryTimers.set(id, timer);
  }

  private scheduleFileRetry(id: string) {
    if (this.fileRetryTimers.has(id)) return;
    const timer = window.setTimeout(() => {
      this.fileRetryTimers.delete(id);
      const photo = this.photos.find((item) => item.id === id);
      if (!photo) return;
      if (this.fileUrls.has(id) || this.fileLoading.has(id)) return;
      this.fileFailed.delete(id);
      this.fileRetryAfter.delete(id);
      this.ensureFile(photo);
    }, this.mediaRetryDelayMs);
    this.fileRetryTimers.set(id, timer);
  }

  private clearThumbRetryTimer(id: string) {
    const timer = this.thumbRetryTimers.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.thumbRetryTimers.delete(id);
    }
  }

  private clearFileRetryTimer(id: string) {
    const timer = this.fileRetryTimers.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.fileRetryTimers.delete(id);
    }
  }
}
