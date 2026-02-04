import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-security",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './security-section.component.html',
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
      .field-grid {
        display: grid;
        gap: 12px;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      }
      label span {
        display: block;
        font-size: 12px;
        color: var(--settings-muted);
        margin-bottom: 6px;
      }
      input {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        padding: 10px 12px;
      }
      .hint {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .sessions {
        border-top: 1px solid var(--settings-border);
        padding-top: 12px;
      }
      .sessions-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
      }
      .session-item {
        border: 1px solid var(--settings-border);
        border-radius: 10px;
        padding: 10px 12px;
        background: var(--settings-surface);
        margin-bottom: 8px;
      }
      .session-device {
        font-weight: 600;
      }
      .session-date {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .empty {
        font-size: 13px;
        color: var(--settings-muted);
      }
    `
  ]
})
export class SecuritySectionComponent {
  currentPassword = "";
  newPassword = "";
  confirmPassword = "";
  status = "";
  sessions: { id: string; device: string; lastSeen: string }[] = [];

  constructor(private profile: UserProfileService, public i18n: I18nService) {
    this.profile.listSessions().subscribe((sessions) => (this.sessions = sessions));
  }

  updatePassword() {
    if (!this.currentPassword || !this.newPassword) {
      this.status = this.i18n.t("settings.security.error.fields");
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.status = this.i18n.t("settings.security.error.mismatch");
      return;
    }
    this.profile.changePassword({ currentPassword: this.currentPassword, newPassword: this.newPassword }).subscribe(() => {
      this.status = this.i18n.t("settings.security.status.sent");
      this.currentPassword = "";
      this.newPassword = "";
      this.confirmPassword = "";
      setTimeout(() => (this.status = ""), 2000);
    });
  }

  logoutAll() {
    this.profile.logoutAllSessions().subscribe(() => {
      this.status = this.i18n.t("settings.security.status.sessions");
      setTimeout(() => (this.status = ""), 2000);
    });
  }
}
