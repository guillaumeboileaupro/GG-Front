import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from "@angular/core";
import { CreateShareRequestDto, ShareDto, ShareTargetType } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";

type ExpirationMode = "never" | "1d" | "7d" | "custom";

@Component({
  selector: "app-share-panel",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./share-panel.component.html",
  styleUrls: ["./share-panel.component.css"]
})
export class SharePanelComponent implements OnChanges {
  @Input() open = false;
  @Input() targetType: ShareTargetType | null = null;
  @Input() targetId: string | null = null;
  @Input() targetName: string | null = null;
  @Output() close = new EventEmitter<void>();

  share: ShareDto | null = null;
  loading = false;
  error: string | null = null;
  expirationMode: ExpirationMode = "never";
  customDate = "";
  updating = false;

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["open"] || changes["targetId"] || changes["targetType"]) {
      if (this.open && this.targetType && this.targetId) {
        this.loadShare();
      } else if (!this.open) {
        this.share = null;
        this.error = null;
        this.loading = false;
      }
    }
  }

  private loadShare() {
    if (!this.targetType || !this.targetId) return;
    this.loading = true;
    this.error = null;
    const payload: CreateShareRequestDto = {
      targetType: this.targetType,
      targetId: this.targetId
    };
    this.api.ensureShare(payload).subscribe({
      next: (share) => {
        this.share = share;
        this.loading = false;
        this.syncExpirationState();
      },
      error: () => {
        this.loading = false;
        this.error = this.i18n.t("errors.share.createFailed");
      }
    });
  }

  private syncExpirationState() {
    if (!this.share?.expiresAt) {
      this.expirationMode = "never";
      this.customDate = "";
      return;
    }
    const expiresAt = new Date(this.share.expiresAt);
    const today = new Date();
    const diffDays = Math.round((expiresAt.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) {
      this.expirationMode = "1d";
    } else if (diffDays === 7) {
      this.expirationMode = "7d";
    } else {
      this.expirationMode = "custom";
    }
    this.customDate = expiresAt.toISOString().slice(0, 10);
  }

  get shareUrl() {
    if (!this.share?.token) return "";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/s/${this.share.token}`;
  }

  get isRevoked() {
    return Boolean(this.share?.revokedAt);
  }

  get isExpired() {
    if (!this.share?.expiresAt) return false;
    return new Date(this.share.expiresAt).getTime() <= Date.now();
  }

  get isInactive() {
    return this.isRevoked || this.isExpired;
  }

  typeLabel(type?: ShareTargetType | null) {
    if (!type) return this.i18n.t("common.na");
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

  copyLink() {
    if (!this.shareUrl) return;
    copyToClipboard(this.shareUrl);
  }

  setExpirationMode(mode: ExpirationMode) {
    this.expirationMode = mode;
    if (!this.share) return;
    if (mode === "never") {
      this.updateExpiration(null);
      return;
    }
    if (mode === "1d") {
      this.updateExpiration(this.shiftDate(1));
      return;
    }
    if (mode === "7d") {
      this.updateExpiration(this.shiftDate(7));
      return;
    }
    if (mode === "custom" && this.customDate) {
      this.updateExpiration(this.customDate);
    }
  }

  onCustomDateChange(value: string) {
    this.customDate = value;
    if (this.expirationMode === "custom" && value) {
      this.updateExpiration(value);
    }
  }

  private shiftDate(days: number) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString();
  }

  private updateExpiration(value: string | null) {
    if (!this.share) return;
    this.updating = true;
    this.api.updateShare(this.share.id, { expiresAt: value }).subscribe({
      next: (updated) => {
        this.share = updated;
        this.updating = false;
        this.syncExpirationState();
      },
      error: () => {
        this.updating = false;
        this.error = this.i18n.t("errors.share.updateFailed");
      }
    });
  }

  revoke() {
    if (!this.share) return;
    this.updating = true;
    this.api.revokeShare(this.share.id).subscribe({
      next: () => {
        this.updating = false;
        if (this.share) {
          this.share.revokedAt = new Date().toISOString();
        }
      },
      error: () => {
        this.updating = false;
        this.error = this.i18n.t("errors.share.revokeFailed");
      }
    });
  }

  reactivate() {
    if (!this.share) return;
    this.updating = true;
    this.api.reactivateShare(this.share.id).subscribe({
      next: (updated) => {
        this.share = updated;
        this.updating = false;
        this.syncExpirationState();
      },
      error: () => {
        this.updating = false;
        this.error = this.i18n.t("errors.share.reactivateFailed");
      }
    });
  }

  onClose() {
    this.close.emit();
  }
}
