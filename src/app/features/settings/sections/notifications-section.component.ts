import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SettingsService } from "../services/settings.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-notifications",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notifications-section.component.html',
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
    `
  ]
})
export class NotificationsSectionComponent {
  state = { ...this.settings.snapshot.notifications };
  status = "";

  constructor(private settings: SettingsService, public i18n: I18nService) {}

  save() {
    this.settings.update({ notifications: { ...this.state } });
    this.status = this.i18n.t("settings.status.updated");
    setTimeout(() => (this.status = ""), 2000);
  }
}
