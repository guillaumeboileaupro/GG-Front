import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SettingsService } from "../services/settings.service";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-privacy",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './privacy-section.component.html',
  styles: [
    `
      .section {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .muted {
        color: var(--settings-muted);
        font-size: 13px;
        margin: 0;
      }
      .toggle-list {
        display: grid;
        gap: 14px;
      }
      .toggle {
        display: grid;
        grid-template-columns: 42px 1fr;
        gap: 12px;
        align-items: center;
        border: 1px solid var(--settings-border);
        border-radius: 12px;
        padding: 12px;
        background: var(--settings-surface);
        cursor: pointer;
      }
      .toggle input {
        display: none;
      }
      .toggle-ui {
        width: 42px;
        height: 24px;
        border-radius: 999px;
        border: 1px solid var(--settings-border);
        background: var(--settings-panel);
        position: relative;
      }
      .toggle-ui::after {
        content: "";
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: var(--settings-muted);
        position: absolute;
        top: 2px;
        left: 2px;
        transition: transform 0.2s ease, background 0.2s ease;
      }
      .toggle input:checked + .toggle-ui {
        border-color: var(--settings-accent);
      }
      .toggle input:checked + .toggle-ui::after {
        transform: translateX(18px);
        background: var(--settings-accent);
      }
      .label {
        font-weight: 600;
      }
      .desc {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
      }
    `
  ]
})
export class PrivacySectionComponent {
  state = { ...this.settings.snapshot.privacy };
  status = "";

  constructor(private settings: SettingsService, private profile: UserProfileService, public i18n: I18nService) {}

  save() {
    this.settings.update({ privacy: { ...this.state } });
    this.status = this.i18n.t("settings.status.updated");
    setTimeout(() => (this.status = ""), 2000);
  }

  downloadData() {
    const payload = this.profile.exportProfile();
    const url = URL.createObjectURL(payload);
    const link = document.createElement("a");
    link.href = url;
    link.download = this.buildExportFilename();
    link.click();
    URL.revokeObjectURL(url);
    this.status = this.i18n.t("settings.privacy.exported");
    setTimeout(() => (this.status = ""), 2000);
  }

  manageSessions() {
    this.status = this.i18n.t("settings.privacy.sessionsSoon");
    setTimeout(() => (this.status = ""), 2000);
  }

  private buildExportFilename() {
    const now = new Date();
    const pad = (value: number) => value.toString().padStart(2, "0");
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
      now.getHours()
    )}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    return `mes-donnees-${stamp}.json`;
  }
}
