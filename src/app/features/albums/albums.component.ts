import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AlbumDetailDto, AlbumDto, AlbumImageDto, PhotoDto, ShareTargetType } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { SharePanelComponent } from "../share-panel/share-panel.component";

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
}
