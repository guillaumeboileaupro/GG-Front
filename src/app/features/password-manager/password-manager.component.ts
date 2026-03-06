import { CommonModule } from "@angular/common";
import { Component, signal } from "@angular/core";
import { AppConfigService } from "../../core/config/app-config.service";
import { I18nService } from "../../core/utils/i18n.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";

@Component({
  selector: "app-password-manager",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./password-manager.component.html",
  styleUrls: ["./password-manager.component.css"]
})
export class PasswordManagerComponent {
  copying = signal(false);
  copied = signal(false);

  constructor(private cfg: AppConfigService, public i18n: I18nService) {}

  get vaultUrl(): string {
    return this.cfg.passwordManagerUrl;
  }

  openVaultInCurrentTab(): void {
    if (typeof window === "undefined") return;
    window.location.href = this.vaultUrl;
  }

  openVaultInNewTab(): void {
    if (typeof window === "undefined") return;
    window.open(this.vaultUrl, "_blank", "noopener,noreferrer");
  }

  async copyVaultUrl(): Promise<void> {
    if (this.copying()) return;
    this.copying.set(true);
    this.copied.set(false);
    try {
      await copyToClipboard(this.vaultUrl);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2200);
    } finally {
      this.copying.set(false);
    }
  }
}
