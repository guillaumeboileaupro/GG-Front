import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ShareListItemDto, ShareTargetType } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { SharePanelComponent } from "../share-panel/share-panel.component";

@Component({
  selector: "app-shares",
  standalone: true,
  imports: [CommonModule, SharePanelComponent],
  templateUrl: "./shares.component.html",
  styleUrls: ["./shares.component.css"]
})
export class SharesComponent implements OnInit {
  shares: ShareListItemDto[] = [];
  loading = false;
  error = "";

  sharePanelOpen = false;
  shareTargetType: ShareTargetType | null = null;
  shareTargetId: string | null = null;
  shareTargetName: string | null = null;

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = "";
    this.api.listShares().subscribe({
      next: (shares) => {
        this.shares = shares || [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = this.i18n.t("share.list.error");
      }
    });
  }

  shareUrl(share: ShareListItemDto) {
    if (!share.token) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/s/${share.token}`;
  }

  copyLink(share: ShareListItemDto) {
    const url = this.shareUrl(share);
    if (!url) return;
    copyToClipboard(url);
  }

  isExpired(share: ShareListItemDto) {
    if (!share.expiresAt) return false;
    return new Date(share.expiresAt).getTime() <= Date.now();
  }

  isInactive(share: ShareListItemDto) {
    return Boolean(share.revokedAt) || this.isExpired(share);
  }

  statusLabel(share: ShareListItemDto) {
    if (share.revokedAt) return this.i18n.t("share.status.revoked");
    if (this.isExpired(share)) return this.i18n.t("share.status.expired");
    return this.i18n.t("share.status.active");
  }

  typeLabel(type: ShareTargetType) {
    const key =
      type === "note"
        ? "share.type.note"
        : type === "file"
          ? "share.type.file"
          : type === "folder"
            ? "share.type.folder"
            : type === "image"
              ? "share.type.image"
              : type === "calendar"
                ? "share.type.calendar"
                : "share.type.album";
    return this.i18n.t(key);
  }

  openManage(share: ShareListItemDto) {
    this.shareTargetType = share.targetType;
    this.shareTargetId = share.targetId;
    this.shareTargetName = share.targetName || null;
    this.sharePanelOpen = true;
  }

  closeSharePanel() {
    this.sharePanelOpen = false;
    this.shareTargetType = null;
    this.shareTargetId = null;
    this.shareTargetName = null;
    this.load();
  }

  revoke(share: ShareListItemDto) {
    this.api.revokeShare(share.id).subscribe({
      next: () => {
        share.revokedAt = new Date().toISOString();
      },
      error: () => {
        this.error = this.i18n.t("share.list.revokeError");
      }
    });
  }

  reactivate(share: ShareListItemDto) {
    this.api.reactivateShare(share.id).subscribe({
      next: (updated) => {
        share.token = updated.token;
        share.revokedAt = updated.revokedAt ?? null;
        share.expiresAt = updated.expiresAt ?? null;
      },
      error: () => {
        this.error = this.i18n.t("share.list.reactivateError");
      }
    });
  }
}
