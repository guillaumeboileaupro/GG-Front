import { Component, OnDestroy, OnInit, computed } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { UserProfileService } from "../settings/services/user-profile.service";
import { formatDateTime } from "../../core/utils/date.util";
import { ApiService } from "../../core/api/api.service";
import { buildUserFullName, buildUserInitial, UserNameLike } from "../../core/utils/user-name.util";
import { I18nService } from "../../core/utils/i18n.service";

type ResolvedUser = UserNameLike & {
  id?: string;
  email?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  avatarUrl?: string;
  role?: string;
  roles?: string[];
  createdAt?: string;
  lastLoginAt?: string;
};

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
      .avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 14px;
        display: block;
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
      .status.error {
        color: var(--danger);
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
  googleEmail = "";
  googleError = "";
  private oauthListener = (event: MessageEvent) => {
    if (event?.data?.type !== "google-oauth") return;
    if (event?.data?.status === "ok") {
      this.googleError = "";
      this.checkGoogleStatus();
      return;
    }
    this.googleConnected = false;
    this.googleLoading = false;
    this.googleError = this.toOauthErrorMessage(event?.data?.reason, event?.data?.description);
  };

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private profile: UserProfileService,
    private api: ApiService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    window.addEventListener("message", this.oauthListener);
    this.auth.fetchMe().subscribe({ error: () => {} });
    const google = (this.route.snapshot.queryParamMap.get("google") || "").toLowerCase();
    if (google === "connected") {
      this.status = this.i18n.t("user.google.status.connected");
      setTimeout(() => (this.status = ""), 3000);
    } else if (google === "error") {
      const reason = (this.route.snapshot.queryParamMap.get("reason") || "").toLowerCase();
      this.googleError =
        reason.includes("google_not_configured")
          ? this.i18n.t("user.google.error.client")
          : this.i18n.t("user.google.error.generic");
    }
    this.checkGoogleStatus();
  }

  ngOnDestroy(): void {
    window.removeEventListener("message", this.oauthListener);
  }

  private resolveUser(raw: JsonValue): ResolvedUser | null {
    if (!raw) return null;
    if (typeof raw === "object" && raw && "user" in raw) {
      const nested = (raw as { user?: JsonValue }).user;
      if (nested && typeof nested === "object") return nested as ResolvedUser;
    }
    return raw as ResolvedUser;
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

  avatarUrl(u: { avatarUrl?: string }) {
    return (u.avatarUrl || this.profile.snapshot.avatarUrl || "").trim();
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
    this.googleLoading = true;
    this.googleError = "";
    window.location.href = this.api.googleAuthStartPath();
  }

  checkGoogleStatus(done?: (connected: boolean) => void) {
    if (!this.googlePrefs.mail) {
      this.googleConnected = false;
      this.googleEmail = "";
      this.googleLoading = false;
      done?.(false);
      return;
    }
    this.googleLoading = true;
    this.api.getGoogleAuthStatus().subscribe({
      next: (status) => {
        this.googleConnected = status.connected === true;
        this.googleEmail = status.email || "";
        this.googleLoading = false;
        done?.(this.googleConnected);
      },
      error: () => {
        this.googleConnected = false;
        this.googleEmail = "";
        this.googleLoading = false;
        done?.(false);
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

  private toOauthErrorMessage(reason?: string, description?: string) {
    const normalizedReason = (reason || "").toLowerCase();
    const normalizedDescription = (description || "").toLowerCase();

    if (normalizedReason === "access_denied" || normalizedDescription.includes("access_denied")) {
      return this.i18n.t("user.google.error.accessDenied");
    }
    if (normalizedReason === "invalid_client" || normalizedReason === "unauthorized_client") {
      return this.i18n.t("user.google.error.client");
    }
    if (normalizedDescription.includes("not completed") || normalizedDescription.includes("not verified")) {
      return this.i18n.t("user.google.error.notVerified");
    }
    return this.i18n.t("user.google.error.generic");
  }
}
