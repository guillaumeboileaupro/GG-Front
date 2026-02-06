import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import {
  ResolveShareResponseDto,
  ShareAlbumPayloadDto,
  ShareCalendarPayloadDto,
  ShareFilePayloadDto,
  ShareFolderPayloadDto,
  ShareImagePayloadDto,
  ShareNotePayloadDto
} from "personal-cloud-shared";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-share-viewer",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./share-viewer.component.html",
  styleUrls: ["./share-viewer.component.css"]
})
export class ShareViewerComponent implements OnInit {
  loading = true;
  error: string | null = null;
  share?: ResolveShareResponseDto;

  albumViewerOpen = false;
  albumViewerIndex = 0;

  constructor(private route: ActivatedRoute, private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get("token");
    if (!token) {
      this.error = this.i18n.t("errors.share.invalid");
      this.loading = false;
      return;
    }

    this.api.resolvePublicShare(token).subscribe({
      next: (share) => {
        this.share = share as ResolveShareResponseDto;
        this.loading = false;
      },
      error: (err) => {
        if (err?.status === 410) {
          const code = err?.error?.code;
          if (code === "revoked") {
            this.error = this.i18n.t("errors.share.revoked");
          } else if (code === "expired") {
            this.error = this.i18n.t("errors.share.expired");
          } else {
            this.error = this.i18n.t("errors.share.invalid");
          }
        } else if (err?.status === 404) {
          this.error = this.i18n.t("errors.share.invalid");
        } else {
          this.error = this.i18n.t("errors.share.invalid");
        }
        this.loading = false;
      }
    });
  }

  formatSize(value?: number) {
    if (!value && value !== 0) return this.i18n.t("common.na");
    if (value < 1024) return `${value} ${this.i18n.t("share.units.bytes")}`;
    const kb = value / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} ${this.i18n.t("share.units.kb")}`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} ${this.i18n.t("share.units.mb")}`;
    const gb = mb / 1024;
    return `${gb.toFixed(1)} ${this.i18n.t("share.units.gb")}`;
  }

  get noteTarget(): ShareNotePayloadDto | null {
    if (!this.share || this.share.targetType !== "note") return null;
    return this.share.target as ShareNotePayloadDto;
  }

  get fileTarget(): ShareFilePayloadDto | null {
    if (!this.share || this.share.targetType !== "file") return null;
    return this.share.target as ShareFilePayloadDto;
  }

  get folderTarget(): ShareFolderPayloadDto | null {
    if (!this.share || this.share.targetType !== "folder") return null;
    return this.share.target as ShareFolderPayloadDto;
  }

  get imageTarget(): ShareImagePayloadDto | null {
    if (!this.share || this.share.targetType !== "image") return null;
    return this.share.target as ShareImagePayloadDto;
  }

  get calendarTarget(): ShareCalendarPayloadDto | null {
    if (!this.share || this.share.targetType !== "calendar") return null;
    return this.share.target as ShareCalendarPayloadDto;
  }

  get albumTarget(): ShareAlbumPayloadDto | null {
    if (!this.share || this.share.targetType !== "album") return null;
    return this.share.target as ShareAlbumPayloadDto;
  }

  openAlbumViewer(index: number) {
    if (!this.albumTarget || index < 0 || index >= this.albumTarget.images.length) return;
    this.albumViewerIndex = index;
    this.albumViewerOpen = true;
  }

  closeAlbumViewer() {
    this.albumViewerOpen = false;
  }

  nextAlbumImage() {
    const album = this.albumTarget;
    if (!album || !album.images.length) return;
    this.albumViewerIndex = (this.albumViewerIndex + 1) % album.images.length;
  }

  prevAlbumImage() {
    const album = this.albumTarget;
    if (!album || !album.images.length) return;
    this.albumViewerIndex = (this.albumViewerIndex - 1 + album.images.length) % album.images.length;
  }

  currentAlbumImage() {
    const album = this.albumTarget;
    if (!album) return null;
    return album.images[this.albumViewerIndex] || null;
  }
}
