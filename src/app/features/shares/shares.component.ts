import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import { ShareDto } from "personal-cloud-shared";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { DialogService } from "../../core/ui/dialog.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-shares",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./shares.component.html",
  styleUrls: ["./shares.component.css"]
})
export class SharesComponent implements OnInit {
  shares: ShareDto[] = [];
  unavailable = false;
  message = "";
  origin = typeof window !== "undefined" ? window.location.origin : "";

  constructor(private api: ApiService, private dialog: DialogService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.api.listShares().subscribe({
      next: (shares) => (this.shares = shares),
      error: () => (this.unavailable = true)
    });
  }

  async create() {
    const resourceId = await this.dialog.prompt({
      title: this.i18n.t("shares.dialog.create.title"),
      message: this.i18n.t("shares.dialog.create.message"),
      placeholder: this.i18n.t("shares.dialog.create.placeholder")
    });
    const resourceType = await this.dialog.prompt({
      title: this.i18n.t("shares.dialog.type.title"),
      message: this.i18n.t("shares.dialog.type.message"),
      placeholder: this.i18n.t("shares.dialog.type.placeholder")
    });
    if (!resourceId || !resourceType) return;
    this.api.createShare({ resourceId, resourceType }).subscribe({
      next: (share) => {
        this.message = this.i18n.t("shares.status.created");
        this.shares = [share, ...this.shares];
        const url = `${this.origin}/s/${share.token}`;
        copyToClipboard(url);
      },
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("shares.error.createFailed")
        })
    });
  }

  async revoke(share: ShareDto) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t("shares.dialog.revoke.title"),
      message: this.i18n.t("shares.dialog.revoke.message")
    });
    if (!ok) return;
    this.api.revokeShare(share.id).subscribe({
      next: () => (this.shares = this.shares.filter((s) => s.id !== share.id)),
      error: (err) =>
        this.dialog.confirm({
          title: this.i18n.t("common.error"),
          message: err.message || this.i18n.t("shares.error.revokeFailed")
        })
    });
  }

  copyUrl(share: ShareDto) {
    const url = `${this.origin}/s/${share.token}`;
    copyToClipboard(url);
    this.message = this.i18n.t("shares.status.copied");
  }
}
