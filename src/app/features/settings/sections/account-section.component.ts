import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { AuthService } from "../../../core/auth/auth.service";
import { UserProfileService } from "../services/user-profile.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-account",
  standalone: true,
  imports: [CommonModule],
  templateUrl: './account-section.component.html',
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
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      }
      .field label {
        display: block;
        font-size: 12px;
        color: var(--settings-muted);
        margin-bottom: 6px;
      }
      .value {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        font-size: 14px;
      }
      .value.admin {
        color: var(--danger);
        font-weight: 600;
      }
      .copy-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .copy-row span {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 12px;
      }
      .copy-row .btn {
        flex-shrink: 0;
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
      }
      .banner {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        font-size: 13px;
      }
      .modal {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 60;
      }
      .modal-backdrop {
        position: absolute;
        inset: 0;
        background: var(--overlay);
      }
      .modal-card {
        position: relative;
        background: var(--settings-panel);
        border-radius: 14px;
        border: 1px solid var(--settings-border);
        padding: 18px;
        width: min(440px, 90vw);
        z-index: 1;
      }
      .modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 16px;
      }
    `
  ]
})
export class AccountSectionComponent {
  deleteOpen = false;
  message = "";

  constructor(private auth: AuthService, private profile: UserProfileService, public i18n: I18nService) {}

  private get userSnapshot(): { id?: string; email?: string; createdAt?: string; role?: string; roles?: string[] } | null {
    return this.auth.user();
  }

  get email() {
    return this.userSnapshot?.email || "";
  }

  get userId() {
    return this.userSnapshot?.id || "";
  }

  get createdAt() {
    return this.userSnapshot?.createdAt || "";
  }

  get roleLabel() {
    const u = this.userSnapshot;
    if (!u) return "-";
    const roles = (u.roles || []).map((r) => r.toLowerCase());
    const role = (u.role || "").toLowerCase();
    if (roles.includes("admin") || role.includes("admin")) return this.i18n.t("roles.admin");
    if (role.includes("user")) return this.i18n.t("roles.user");
    return this.i18n.t("roles.user");
  }

  get isAdmin() {
    const u = this.userSnapshot;
    if (!u) return false;
    const roles = (u.roles || []).map((r) => r.toLowerCase());
    const role = (u.role || "").toLowerCase();
    return roles.includes("admin") || role.includes("admin");
  }

  logout() {
    this.auth.logout();
    this.message = this.i18n.t("settings.account.message.loggedOut");
  }

  copyId() {
    if (!this.userId) return;
    navigator.clipboard?.writeText(this.userId);
    this.message = this.i18n.t("settings.account.message.idCopied");
    setTimeout(() => (this.message = ""), 2000);
  }

  openDelete() {
    this.deleteOpen = true;
  }

  closeDelete() {
    this.deleteOpen = false;
  }

  confirmDelete() {
    this.profile.requestAccountDeletion().subscribe(() => {
      this.message = this.i18n.t("settings.account.message.deleteRequested");
    });
    this.deleteOpen = false;
  }
}
