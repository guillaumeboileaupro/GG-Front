import { CommonModule } from "@angular/common";
import { Component, Input, OnChanges, SimpleChanges } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ShareLinkDto, ShareTargetType } from "personal-cloud-shared";
import { SharesApiService } from "../api/shares-api.service";
import { I18nPipe } from "../utils/i18n.pipe";

@Component({
  selector: "share-panel",
  standalone: true,
  imports: [CommonModule, FormsModule, I18nPipe],
  templateUrl: "./share-panel.component.html",
  styleUrls: ["./share-panel.component.css"]
})
export class SharePanelComponent implements OnChanges {
  @Input() open = false;
  @Input({ required: true }) targetType!: ShareTargetType;
  @Input({ required: true }) targetId!: string;
  @Input() targetName = "";
  @Input() displayType = "";

  shareInfo: ShareLinkDto | null = null;
  shareLink = "";
  shareExpiry: "never" | "1d" | "7d" | "custom" = "never";
  shareCustomDate = "";

  private lastKey = "";

  constructor(private sharesApi: SharesApiService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.open) return;
    if (!this.targetId || !this.targetType) return;
    const key = `${this.targetType}:${this.targetId}`;
    if (changes["open"] || changes["targetId"] || changes["targetType"]) {
      if (key !== this.lastKey) {
        this.lastKey = key;
      }
      this.loadShare();
    }
  }

  copyShareLink() {
    if (!this.shareLink) return;
    navigator.clipboard.writeText(this.shareLink);
  }

  updateShareExpiry(choice: "never" | "1d" | "7d" | "custom") {
    this.shareExpiry = choice;
    if (choice !== "custom") {
      this.shareCustomDate = "";
    }
    this.applyShareExpiry();
  }

  updateShareCustomDate(value: string) {
    this.shareCustomDate = value;
    this.applyShareExpiry();
  }

  toggleShareActive() {
    if (!this.shareInfo) {
      this.createShare();
      return;
    }
    if (!this.isShareActive()) {
      this.createShare();
      return;
    }
    this.sharesApi.revokeShare(this.shareInfo.id).subscribe({
      next: () => {
        this.shareInfo = { ...this.shareInfo!, revokedAt: new Date().toISOString() };
      }
    });
  }

  shareStatusLabel(): string {
    if (!this.shareInfo) return "";
    if (this.shareInfo.revokedAt) return "share.statusDisabled";
    if (this.isExpired(this.shareInfo.expiresAt)) return "share.statusExpired";
    return "share.statusActive";
  }

  isShareActive(): boolean {
    return !!this.shareInfo && !this.shareInfo.revokedAt && !this.isExpired(this.shareInfo.expiresAt);
  }

  private loadShare() {
    const key = `${this.targetType}:${this.targetId}`;
    this.lastKey = key;
    this.sharesApi
      .listShares({ targetType: this.targetType, q: this.targetId, page: 1, pageSize: 50 })
      .subscribe({
        next: (resp) => {
          const matches = (resp.items || []).filter((item) => item.targetId === this.targetId);
          if (!matches.length) {
            this.createShare();
            return;
          }
          const sorted = [...matches].sort((a, b) => {
            const aDate = a.updatedAt || a.createdAt || "";
            const bDate = b.updatedAt || b.createdAt || "";
            return aDate.localeCompare(bDate);
          });
          this.setShare(sorted[sorted.length - 1]);
        },
        error: () => this.createShare()
      });
  }

  private createShare() {
    const expiresAt = this.computeExpiresAt();
    this.sharesApi.createShare({ targetType: this.targetType, targetId: this.targetId, expiresAt: expiresAt || undefined }).subscribe({
      next: (share) => this.setShare(share)
    });
  }

  private applyShareExpiry() {
    if (!this.shareInfo) return;
    const expiresAt = this.computeExpiresAt();
    this.sharesApi.patchShare(this.shareInfo.id, { expiresAt: expiresAt ?? null }).subscribe({
      next: (share) => this.setShare(share)
    });
  }

  private computeExpiresAt(): string | null {
    if (this.shareExpiry === "never") return null;
    const base = new Date();
    if (this.shareExpiry === "1d") {
      return new Date(base.getTime() + 24 * 60 * 60 * 1000).toISOString();
    }
    if (this.shareExpiry === "7d") {
      return new Date(base.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    if (this.shareExpiry === "custom" && this.shareCustomDate) {
      const next = new Date(`${this.shareCustomDate}T23:59:59`);
      if (!Number.isNaN(next.getTime())) return next.toISOString();
    }
    return null;
  }

  private isExpired(expiresAt?: string | null): boolean {
    if (!expiresAt) return false;
    const date = new Date(expiresAt);
    if (Number.isNaN(date.getTime())) return false;
    return date.getTime() <= Date.now();
  }

  private buildShareLink(share: ShareLinkDto): string {
    const path = share.publicUrl || `/s/${share.token}`;
    return `${window.location.origin}${path}`;
  }

  private setShare(share: ShareLinkDto) {
    this.shareInfo = share;
    this.shareLink = this.buildShareLink(share);
    this.setExpiryFromShare(share);
  }

  private setExpiryFromShare(share: ShareLinkDto) {
    if (!share.expiresAt) {
      this.shareExpiry = "never";
      this.shareCustomDate = "";
      return;
    }
    const exp = new Date(share.expiresAt);
    if (Number.isNaN(exp.getTime())) {
      this.shareExpiry = "custom";
      this.shareCustomDate = "";
      return;
    }
    const diffDays = Math.round((exp.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) this.shareExpiry = "1d";
    else if (diffDays === 7) this.shareExpiry = "7d";
    else this.shareExpiry = "custom";
    this.shareCustomDate = exp.toISOString().split("T")[0];
  }
}
