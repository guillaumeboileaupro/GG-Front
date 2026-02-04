import { Component, OnDestroy, OnInit, computed } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { UserProfileService } from "../settings/services/user-profile.service";
import { formatDateTime } from "../../core/utils/date.util";
import { ApiService } from "../../core/api/api.service";
import { buildUserFullName, buildUserInitial, UserNameLike } from "../../core/utils/user-name.util";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-user",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user.component.html',
  styles: [
    `
      .page {
        padding: 16px 0 24px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        max-width: 980px;
      }
      .page-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--border);
      }
      .title-block {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .page-header h2 {
        margin: 0 0 4px;
        font-size: 20px;
      }
      .page-header p {
        margin: 0;
        color: var(--muted);
        font-size: 13px;
      }
      .avatar {
        width: 40px;
        height: 40px;
        border-radius: 14px;
        background: var(--accent);
        color: var(--btn-text);
        display: grid;
        place-items: center;
        font-weight: 700;
        font-size: 14px;
      }
      .header-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .header-actions .btn {
        height: 32px;
        padding: 0 12px;
        box-shadow: none;
        border-radius: 10px;
        font-size: 12px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }
      .card {
        border: 1px solid var(--border);
        background: var(--surface);
        border-radius: 12px;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .card-title {
        font-weight: 600;
        font-size: 13px;
        margin-bottom: 6px;
      }
      .kv {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 12px;
        color: var(--muted);
        padding: 4px 0;
        border-bottom: 1px dashed var(--border);
      }
      .kv:last-of-type {
        border-bottom: none;
      }
      .kv strong {
        color: var(--text);
        font-weight: 600;
        text-align: right;
      }
      .kv strong.admin {
        color: var(--danger);
      }
      .kv strong.ok {
        color: var(--success);
      }
      .kv strong.error {
        color: var(--danger);
      }
      .mono {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 11px;
      }
      .actions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .google-actions {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .toggle-list {
        display: grid;
        gap: 8px;
        margin-top: 4px;
      }
      .toggle-line {
        display: grid;
        grid-template-columns: 36px 1fr;
        gap: 8px;
        align-items: center;
        font-size: 12px;
        color: var(--muted);
      }
      .toggle-line input {
        display: none;
      }
      .toggle-ui {
        width: 32px;
        height: 18px;
        border-radius: 999px;
        border: 1px solid var(--border);
        background: var(--surface-2);
        position: relative;
      }
      .toggle-ui::after {
        content: "";
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: var(--muted);
        position: absolute;
        top: 2px;
        left: 2px;
        transition: transform 0.2s ease, background 0.2s ease;
      }
      .toggle-line input:checked + .toggle-ui::after {
        transform: translateX(14px);
        background: var(--accent);
      }
      .small {
        padding: 0 10px;
        height: 30px;
        font-size: 11px;
        border-radius: 8px;
        align-self: flex-start;
      }
      .hint,
      .status {
        color: var(--muted);
        font-size: 12px;
      }
      @media (max-width: 900px) {
        .grid {
          grid-template-columns: 1fr;
        }
        .actions {
          grid-template-columns: 1fr;
        }
      }
    `
  ]
})
export class UserComponent implements OnInit, OnDestroy {
  user = computed(() => this.resolveUser(this.auth.user()));
  status = "";
  googlePrefs = this.loadGooglePrefs();
  googleConnected = false;
  googleLoading = false;
  private oauthListener = (event: MessageEvent) => {
    if (event?.data?.type !== "google-oauth") return;
    this.googleConnected = event?.data?.status === "ok";
  };

  constructor(
    private auth: AuthService,
    private router: Router,
    private profile: UserProfileService,
    private api: ApiService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    window.addEventListener("message", this.oauthListener);
    this.auth.fetchMe().subscribe({ error: () => {} });
    this.checkGoogleStatus();
  }

  ngOnDestroy(): void {
    window.removeEventListener("message", this.oauthListener);
  }

  private resolveUser(raw: unknown): {
    id?: string;
    email?: string;
    displayName?: string;
    firstName?: string;
    username?: string;
    role?: string;
    roles?: string[];
    createdAt?: string;
    lastLoginAt?: string;
  } | null {
    if (!raw) return null;
    if (typeof raw === "object" && raw && "user" in raw) {
      const nested = (raw as { user?: unknown }).user;
      if (nested && typeof nested === "object") return nested as Record<string, unknown> as any;
    }
    return raw as any;
  }

  displayLabel(u: { displayName?: string; firstName?: string; lastName?: string; username?: string; email?: string }) {
    const profile = this.profile.snapshot;
    const merged: UserNameLike = {
      firstName: u.firstName || profile.firstName,
      lastName: u.lastName || profile.lastName,
      displayName: u.displayName || profile.displayName,
      username: u.username || profile.username,
      email: u.email || ""
    };
    return buildUserFullName(merged, this.i18n.t("user.missingFirstName"));
  }

  initial(u: { displayName?: string; firstName?: string; lastName?: string; username?: string; email?: string }) {
    const profile = this.profile.snapshot;
    const merged: UserNameLike = {
      firstName: u.firstName || profile.firstName,
      lastName: u.lastName || profile.lastName,
      displayName: u.displayName || profile.displayName,
      username: u.username || profile.username,
      email: u.email || ""
    };
    return buildUserInitial(merged, this.i18n.t("user.missingFirstName"));
  }

  roleLabel(u: { roles?: string[]; role?: string; email?: string }) {
    if (this.isAdmin(u)) return this.i18n.t("roles.admin");
    if (u.roles?.length) return u.roles.join(", ");
    return u.role ? u.role : this.i18n.t("roles.user");
  }

  isAdmin(u: { roles?: string[]; role?: string; email?: string }) {
    const roles = (u.roles || []).map((r) => r.toLowerCase());
    const role = (u.role || "").toLowerCase();
    return roles.includes("admin") || role.includes("admin");
  }

  displayFirstName(u: { firstName?: string }) {
    return u.firstName || this.profile.snapshot.firstName || this.i18n.t("user.missingFirstName");
  }

  displayLastName(u: { lastName?: string }) {
    return u.lastName || this.profile.snapshot.lastName || "-";
  }

  displayUsername(u: { username?: string }) {
    return u.username || this.profile.snapshot.username || "-";
  }

  formatDate(value?: string) {
    return value ? formatDateTime(value) : "-";
  }

  goSettings() {
    this.router.navigateByUrl("/settings");
  }

  downloadProfile() {
    const payload = this.profile.exportProfile();
    const url = URL.createObjectURL(payload);
    const link = document.createElement("a");
    link.href = url;
    link.download = "profil.json";
    link.click();
    URL.revokeObjectURL(url);
    this.status = this.i18n.t("user.status.exported");
    setTimeout(() => (this.status = ""), 2000);
  }

  copyId(id?: string) {
    if (!id) return;
    navigator.clipboard?.writeText(id);
    this.status = this.i18n.t("user.status.idCopied");
    setTimeout(() => (this.status = ""), 2000);
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl("/login");
  }

  connectGoogle() {
    const popup = window.open("about:blank", "google_oauth", "width=520,height=640");
    this.api.startGoogleOAuth().subscribe({
      next: ({ url }) => {
        if (!popup) {
          window.location.href = url;
          return;
        }
        popup.location.href = url;
        const timer = window.setInterval(() => {
          if (popup.closed) {
            window.clearInterval(timer);
            this.checkGoogleStatus();
          }
        }, 500);
      },
      error: () => {
        try {
          popup?.close();
        } catch {
          // noop
        }
        this.googleConnected = false;
      }
    });
  }

  checkGoogleStatus() {
    if (!this.googlePrefs.mail) {
      this.googleConnected = false;
      return;
    }
    this.googleLoading = true;
    this.api.listGmailLabels().subscribe({
      next: () => {
        this.googleConnected = true;
        this.googleLoading = false;
      },
      error: () => {
        this.googleConnected = false;
        this.googleLoading = false;
      }
    });
  }

  saveGooglePrefs() {
    try {
      localStorage.setItem("pc_google_prefs", JSON.stringify(this.googlePrefs));
    } catch {
      // ignore
    }
    this.checkGoogleStatus();
  }

  private loadGooglePrefs() {
    try {
      const raw = localStorage.getItem("pc_google_prefs");
      if (raw) return { drive: true, contacts: true, mail: true, calendar: true, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return { drive: true, contacts: true, mail: true, calendar: true };
  }
}
