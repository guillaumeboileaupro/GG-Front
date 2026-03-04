import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AlbumDetailDto, AlbumDto, AlbumImageDto, PhotoDto, ShareTargetType } from "personal-cloud-shared";
import { ApiService, type PhotoAiSearchItemDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { SharePanelComponent } from "../share-panel/share-panel.component";

const DEMO_ALBUM_PHOTOS: Array<{ id: string; filename: string; url: string; labels: string[] }> = [
  { id: "demo-1", filename: "mountain-lake.jpg", url: "https://picsum.photos/seed/demo-1/1024/640", labels: ["nature", "mountain", "lake"] },
  { id: "demo-2", filename: "city-night.jpg", url: "https://picsum.photos/seed/demo-2/1024/640", labels: ["city", "night", "lights"] },
  { id: "demo-3", filename: "forest-path.jpg", url: "https://picsum.photos/seed/demo-3/1024/640", labels: ["forest", "path"] },
  { id: "demo-4", filename: "beach-sunrise.jpg", url: "https://picsum.photos/seed/demo-4/1024/640", labels: ["beach", "sunrise"] },
  { id: "demo-5", filename: "coffee-table.jpg", url: "https://picsum.photos/seed/demo-5/1024/640", labels: ["coffee", "indoor"] },
  { id: "demo-6", filename: "cat-window.jpg", url: "https://picsum.photos/seed/demo-6/1024/640", labels: ["cat", "pet"] },
  { id: "demo-7", filename: "road-trip.jpg", url: "https://picsum.photos/seed/demo-7/1024/640", labels: ["road", "travel"] },
  { id: "demo-8", filename: "snow-cabin.jpg", url: "https://picsum.photos/seed/demo-8/1024/640", labels: ["snow", "cabin"] },
  { id: "demo-9", filename: "river-bridge.jpg", url: "https://picsum.photos/seed/demo-9/1024/640", labels: ["river", "bridge"] },
  { id: "demo-10", filename: "desert-dunes.jpg", url: "https://picsum.photos/seed/demo-10/1024/640", labels: ["desert", "dunes"] }
];

@Component({
  selector: "app-albums",
  standalone: true,
  imports: [CommonModule, FormsModule, SharePanelComponent],
  templateUrl: "./albums.component.html",
  styleUrls: ["./albums.component.css"]
})
export class AlbumsComponent implements OnInit, OnDestroy {
  view: "list" | "detail" = "list";

  albums: AlbumDto[] = [];
  listLoading = false;
  listError = "";

  activeAlbum: AlbumDto | null = null;
  albumImages: AlbumImageDto[] = [];
  detailLoading = false;

  createPanelOpen = false;
  editPanelOpen = false;
  formName = "";
  formDescription = "";
  saving = false;
  panelError = "";

  addPhotosOpen = false;
  availablePhotos: PhotoDto[] = [];
  availableLoading = false;
  availableError = "";
  selectedPhotoIds = new Set<string>();

  viewerOpen = false;
  viewerIndex = 0;

  menuOpen = false;

  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;

  aiBuilderOpen = false;
  aiKeywords = "";
  aiLoading = false;
  aiError = "";
  aiCandidates: PhotoAiSearchItemDto[] = [];
  aiIndex = 0;
  aiLikeCount = 0;
  aiSkipCount = 0;
  aiNotice = "";
  aiSwipeDirection: "left" | "right" | null = null;
  aiDecisionLoading = false;
  readonly aiSwipeThresholdPx = 120;
  aiDragX = 0;
  aiDragY = 0;
  private aiPointerId: number | null = null;
  private aiStartX = 0;
  private aiStartY = 0;
  private aiDragging = false;

  private thumbUrls = new Map<string, string>();
  private fileUrls = new Map<string, string>();
  private thumbLoading = new Set<string>();
  private fileLoading = new Set<string>();
  private thumbFailed = new Set<string>();
  private fileFailed = new Set<string>();

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.loadAlbums();
  }

  ngOnDestroy(): void {
    this.thumbUrls.forEach((url) => URL.revokeObjectURL(url));
    this.fileUrls.forEach((url) => URL.revokeObjectURL(url));
    this.thumbUrls.clear();
    this.fileUrls.clear();
  }

  loadAlbums() {
    this.listLoading = true;
    this.listError = "";
    this.api.listAlbums().subscribe({
      next: (albums) => {
        this.albums = albums || [];
        this.listLoading = false;
      },
      error: () => {
        this.listLoading = false;
        this.listError = this.i18n.t("album.error.load");
      }
    });
  }

  openAlbum(album: AlbumDto) {
    this.view = "detail";
    this.activeAlbum = album;
    this.menuOpen = false;
    this.panelError = "";
    this.resetAiBuilderState();
    this.loadAlbumDetail(album.id);
  }

  backToList() {
    this.view = "list";
    this.activeAlbum = null;
    this.albumImages = [];
    this.viewerOpen = false;
    this.menuOpen = false;
    this.panelError = "";
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
    this.resetAiBuilderState();
  }

  loadAlbumDetail(id: string) {
    this.detailLoading = true;
    this.api.getAlbum(id).subscribe({
      next: (resp: AlbumDetailDto) => {
        this.detailLoading = false;
        this.activeAlbum = resp.album;
        this.albumImages = resp.images || [];
        this.syncAlbumListEntry(resp.album);
      },
      error: () => {
        this.detailLoading = false;
      }
    });
  }

  openCreatePanel() {
    this.createPanelOpen = true;
    this.editPanelOpen = false;
    this.formName = "";
    this.formDescription = "";
    this.panelError = "";
  }

  openEditPanel() {
    if (!this.activeAlbum) return;
    this.editPanelOpen = true;
    this.createPanelOpen = false;
    this.formName = this.activeAlbum.name || "";
    this.formDescription = this.activeAlbum.description || "";
    this.panelError = "";
    this.menuOpen = false;
  }

  closePanel() {
    this.createPanelOpen = false;
    this.editPanelOpen = false;
    this.panelError = "";
  }

  savePanel() {
    const name = this.formName.trim();
    if (!name) {
      this.panelError = this.i18n.t("album.error.nameRequired");
      return;
    }
    this.saving = true;
    this.panelError = "";
    if (this.editPanelOpen && this.activeAlbum) {
      this.api.updateAlbum(this.activeAlbum.id, { name, description: this.formDescription.trim() }).subscribe({
        next: (updated) => {
          this.saving = false;
          this.activeAlbum = updated;
          this.syncAlbumListEntry(updated);
          this.closePanel();
        },
        error: () => {
          this.saving = false;
          this.panelError = this.i18n.t("album.error.updateFailed");
        }
      });
      return;
    }
    this.api.createAlbum({ name, description: this.formDescription.trim() }).subscribe({
      next: (created) => {
        this.saving = false;
        this.closePanel();
        this.albums = [created, ...this.albums];
      },
      error: () => {
        this.saving = false;
        this.panelError = this.i18n.t("album.error.createFailed");
      }
    });
  }

  toggleMenu() {
    this.menuOpen = !this.menuOpen;
  }

  openAddPhotos() {
    this.addPhotosOpen = true;
    this.selectedPhotoIds.clear();
    this.availableError = "";
    if (!this.availablePhotos.length) {
      this.loadAvailablePhotos();
    }
  }

  closeAddPhotos() {
    this.addPhotosOpen = false;
    this.selectedPhotoIds.clear();
    this.availableError = "";
  }

  loadAvailablePhotos() {
    this.availableLoading = true;
    this.availableError = "";
    this.api.getTimeline({ page: 1, pageSize: 200 }).subscribe({
      next: (resp) => {
        this.availablePhotos = resp.items || [];
        this.availableLoading = false;
      },
      error: () => {
        this.availableLoading = false;
        this.availableError = this.i18n.t("album.error.photosLoad");
      }
    });
  }

  togglePhotoSelection(id: string) {
    if (this.selectedPhotoIds.has(id)) this.selectedPhotoIds.delete(id);
    else this.selectedPhotoIds.add(id);
  }

  addSelectedPhotos() {
    if (!this.activeAlbum || !this.selectedPhotoIds.size) return;
    const ids = Array.from(this.selectedPhotoIds);
    this.api.addImagesToAlbum(this.activeAlbum.id, ids).subscribe({
      next: (resp) => {
        this.activeAlbum = resp.album;
        this.albumImages = resp.images || [];
        this.syncAlbumListEntry(resp.album);
        this.availableError = "";
        this.closeAddPhotos();
      },
      error: () => {
        this.availableError = this.i18n.t("album.error.addFailed");
      }
    });
  }

  removeImage(imageId: string) {
    if (!this.activeAlbum) return;
    this.api.removeImageFromAlbum(this.activeAlbum.id, imageId).subscribe({
      next: (resp) => {
        this.activeAlbum = resp.album;
        this.albumImages = resp.images || [];
        this.syncAlbumListEntry(resp.album);
        this.panelError = "";
      },
      error: () => {
        this.panelError = this.i18n.t("album.error.removeFailed");
      }
    });
  }

  toggleAiBuilder() {
    this.aiBuilderOpen = !this.aiBuilderOpen;
    this.aiError = "";
    this.menuOpen = false;
  }

  generateAiCandidates() {
    if (!this.activeAlbum) return;
    const keywords = this.parseAiKeywords(this.aiKeywords);
    if (!keywords.length) {
      this.aiError = this.i18n.t("album.ai.error.keywordsRequired");
      return;
    }

    this.aiLoading = true;
    this.aiError = "";
    this.aiNotice = "";
    this.aiSwipeDirection = null;
    this.aiDecisionLoading = false;
    this.api.searchPhotosByKeywords(keywords, 160).subscribe({
      next: (resp) => {
        const existingIds = new Set(this.albumImages.map((image) => image.imageId));
        const candidates = (resp.items || []).filter((item) => !existingIds.has(item.photo.id));
        this.aiCandidates = candidates.length ? candidates : this.buildDemoAiCandidates(existingIds);
        this.aiIndex = 0;
        this.aiLikeCount = 0;
        this.aiSkipCount = 0;
        this.aiNotice = candidates.length ? "" : this.i18n.t("album.ai.fallbackDemo");
        this.aiLoading = false;

        const current = this.currentAiCandidate();
        if (current) this.ensureThumbnail(current.photo.id);
      },
      error: () => {
        const existingIds = new Set(this.albumImages.map((image) => image.imageId));
        this.aiCandidates = this.buildDemoAiCandidates(existingIds);
        this.aiIndex = 0;
        this.aiLikeCount = 0;
        this.aiSkipCount = 0;
        this.aiNotice = this.i18n.t("album.ai.fallbackDemo");
        this.aiLoading = false;
        this.aiError = "";
      }
    });
  }

  candidateImageUrl(candidate: PhotoAiSearchItemDto) {
    const photo = candidate.photo as PhotoDto & { thumbnailUrl?: string; fileUrl?: string };
    return photo.thumbnailUrl || photo.fileUrl || this.thumbUrlForId(photo.id);
  }

  currentAiCandidate(): PhotoAiSearchItemDto | null {
    if (this.aiIndex < 0 || this.aiIndex >= this.aiCandidates.length) return null;
    return this.aiCandidates[this.aiIndex] || null;
  }

  swipeLeft() {
    if (this.aiLoading || this.aiDecisionLoading) return;
    const current = this.currentAiCandidate();
    if (!current) return;
    this.aiError = "";
    this.aiSwipeDirection = "left";
    this.aiDragX = -window.innerWidth * 0.55;
    this.aiDragY = 0;
    window.setTimeout(() => {
      this.aiSkipCount += 1;
      this.advanceAiCandidate();
    }, 140);
  }

  swipeRight() {
    if (!this.activeAlbum || this.aiLoading || this.aiDecisionLoading) return;
    const current = this.currentAiCandidate();
    if (!current) return;
    this.aiError = "";

    if (this.isDemoCandidate(current.photo.id)) {
      this.aiSwipeDirection = "right";
      this.aiDragX = window.innerWidth * 0.55;
      this.aiDragY = 0;
      this.aiLikeCount += 1;
      window.setTimeout(() => this.advanceAiCandidate(), 120);
      return;
    }

    this.aiDecisionLoading = true;
    this.aiSwipeDirection = "right";
    this.aiDragX = window.innerWidth * 0.55;
    this.aiDragY = 0;
    this.api.addImagesToAlbum(this.activeAlbum.id, [current.photo.id]).subscribe({
      next: (resp) => {
        this.activeAlbum = resp.album;
        this.albumImages = resp.images || [];
        this.syncAlbumListEntry(resp.album);
        this.aiLikeCount += 1;
        this.aiDecisionLoading = false;
        window.setTimeout(() => this.advanceAiCandidate(), 120);
      },
      error: () => {
        this.aiDecisionLoading = false;
        this.aiSwipeDirection = null;
        this.aiDragX = 0;
        this.aiDragY = 0;
        this.aiError = this.i18n.t("album.ai.error.addFailed");
      }
    });
  }

  aiCardStyle() {
    const rotate = this.aiDragX * 0.04;
    return {
      transform: `translate(${this.aiDragX}px, ${this.aiDragY}px) rotate(${rotate}deg)`,
      transition: this.aiDragging ? "none" : "transform 180ms ease"
    };
  }

  get aiAddOverlayOpacity() {
    const value = Math.max(0, this.aiDragX) / this.aiSwipeThresholdPx;
    if (this.aiSwipeDirection === "right") return 1;
    return Math.min(1, value);
  }

  get aiSkipOverlayOpacity() {
    const value = Math.max(0, -this.aiDragX) / this.aiSwipeThresholdPx;
    if (this.aiSwipeDirection === "left") return 1;
    return Math.min(1, value);
  }

  onAiPointerDown(event: PointerEvent) {
    if (this.aiLoading || this.aiDecisionLoading || !this.currentAiCandidate()) return;
    const target = event.currentTarget as HTMLElement | null;
    target?.setPointerCapture(event.pointerId);
    this.aiPointerId = event.pointerId;
    this.aiStartX = event.clientX;
    this.aiStartY = event.clientY;
    this.aiDragging = true;
    this.aiSwipeDirection = null;
  }

  onAiPointerMove(event: PointerEvent) {
    if (!this.aiDragging || this.aiPointerId !== event.pointerId) return;
    this.aiDragX = event.clientX - this.aiStartX;
    this.aiDragY = 0;
  }

  onAiPointerUp(event: PointerEvent) {
    if (!this.aiDragging || this.aiPointerId !== event.pointerId) return;
    const target = event.currentTarget as HTMLElement | null;
    if (target?.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    }
    this.aiDragging = false;
    this.aiPointerId = null;
    if (Math.abs(this.aiDragX) >= this.aiSwipeThresholdPx) {
      if (this.aiDragX > 0) {
        this.swipeRight();
      } else {
        this.swipeLeft();
      }
      return;
    }
    this.aiDragX = 0;
    this.aiDragY = 0;
  }

  openViewer(index: number) {
    if (index < 0 || index >= this.albumImages.length) return;
    this.viewerIndex = index;
    this.viewerOpen = true;
    const current = this.albumImages[this.viewerIndex];
    if (current) this.ensureFile(current.imageId);
  }

  closeViewer() {
    this.viewerOpen = false;
  }

  prevViewer() {
    if (!this.albumImages.length) return;
    this.viewerIndex = (this.viewerIndex - 1 + this.albumImages.length) % this.albumImages.length;
    const current = this.albumImages[this.viewerIndex];
    if (current) this.ensureFile(current.imageId);
  }

  nextViewer() {
    if (!this.albumImages.length) return;
    this.viewerIndex = (this.viewerIndex + 1) % this.albumImages.length;
    const current = this.albumImages[this.viewerIndex];
    if (current) this.ensureFile(current.imageId);
  }

  viewerImageUrl() {
    const current = this.albumImages[this.viewerIndex];
    if (!current) return "";
    return this.fileUrlForId(current.imageId);
  }

  thumbUrlForId(id: string) {
    const cached = this.thumbUrls.get(id);
    if (cached) return cached;
    if (!this.thumbLoading.has(id) && !this.thumbFailed.has(id)) {
      this.ensureThumbnail(id);
    }
    return "";
  }

  fileUrlForId(id: string) {
    const cached = this.fileUrls.get(id);
    if (cached) return cached;
    if (!this.fileLoading.has(id) && !this.fileFailed.has(id)) {
      this.ensureFile(id);
    }
    return "";
  }

  photoLabel(photo: PhotoDto, index: number) {
    return (
      photo.filename ||
      photo.originalName ||
      photo.title ||
      this.i18n.t("album.photoLabel", undefined, { index: index + 1 })
    );
  }

  openShare() {
    if (!this.activeAlbum) return;
    this.shareTargetType = "album";
    this.shareTargetId = this.activeAlbum.id;
    this.shareTargetName = this.activeAlbum.name;
    this.sharePanelOpen = true;
  }

  closeSharePanel() {
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
  }

  private parseAiKeywords(value: string): string[] {
    const entries = value
      .split(/[,\n;]+/)
      .map((item) => item.trim().toLowerCase())
      .filter((item) => item.length >= 2);

    return Array.from(new Set(entries)).slice(0, 20);
  }

  private advanceAiCandidate() {
    this.aiIndex += 1;
    this.aiSwipeDirection = null;
    this.aiDragX = 0;
    this.aiDragY = 0;
    this.aiDragging = false;
    const next = this.currentAiCandidate();
    if (next) this.ensureThumbnail(next.photo.id);
  }

  private resetAiBuilderState() {
    this.aiBuilderOpen = false;
    this.aiKeywords = "";
    this.aiLoading = false;
    this.aiError = "";
    this.aiNotice = "";
    this.aiCandidates = [];
    this.aiIndex = 0;
    this.aiLikeCount = 0;
    this.aiSkipCount = 0;
    this.aiSwipeDirection = null;
    this.aiDecisionLoading = false;
    this.aiDragX = 0;
    this.aiDragY = 0;
    this.aiPointerId = null;
    this.aiDragging = false;
  }

  private syncAlbumListEntry(updated: AlbumDto) {
    const index = this.albums.findIndex((album) => album.id === updated.id);
    if (index >= 0) {
      this.albums[index] = updated;
    }
  }

  private ensureThumbnail(imageId: string) {
    this.thumbLoading.add(imageId);
    this.api.getPhotoThumbnail(imageId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.thumbUrls.set(imageId, url);
        this.thumbLoading.delete(imageId);
      },
      error: () => {
        this.thumbLoading.delete(imageId);
        this.thumbFailed.add(imageId);
      }
    });
  }

  private ensureFile(imageId: string) {
    this.fileLoading.add(imageId);
    this.api.getPhotoFile(imageId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.fileUrls.set(imageId, url);
        this.fileLoading.delete(imageId);
      },
      error: () => {
        this.fileLoading.delete(imageId);
        this.fileFailed.add(imageId);
      }
    });
  }

  private buildDemoAiCandidates(existingIds: Set<string>): PhotoAiSearchItemDto[] {
    return DEMO_ALBUM_PHOTOS
      .filter((item) => !existingIds.has(item.id))
      .map((item, index) => ({
        score: Math.max(0.5, 0.95 - index * 0.03),
        matches: item.labels,
        photo: {
          id: item.id,
          ownerId: "demo-owner",
          fileId: item.id,
          filename: item.filename,
          thumbnailUrl: item.url
        }
      }));
  }

  private isDemoCandidate(id: string) {
    return id.startsWith("demo-");
  }
}
