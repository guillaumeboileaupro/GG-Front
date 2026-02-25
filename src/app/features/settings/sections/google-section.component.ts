import { Component, OnDestroy, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../../core/api/api.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-google",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './google-section.component.html',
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
      .status-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        border: 1px solid var(--settings-border);
        border-radius: 12px;
        padding: 12px;
        background: var(--settings-surface);
      }
      .label {
        font-weight: 600;
      }
      .status {
        font-size: 12px;
        color: var(--settings-muted);
      }
      .status.ok {
        color: var(--success);
      }
      .status.error {
        color: var(--danger);
      }
      .actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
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
      .desc {
        font-size: 12px;
        color: var(--settings-muted);
      }
      @media (max-width: 700px) {
        .status-row {
          align-items: flex-start;
        }
      }
    `
  ]
})
export class GoogleSectionComponent implements OnInit, OnDestroy {
  googlePrefs = this.loadGooglePrefs();
  googleConnected = false;
  googleLoading = false;
  googleEmail = "";
  googleScopes: string[] = [];
  message = "";
  error = "";
  private oauthListener = (event: MessageEvent) => {
    if (event?.data?.type !== "google-oauth") return;
    if (event?.data?.status === "ok") {
      this.error = "";
      this.checkGoogleStatus();
      return;
    }
    this.googleConnected = false;
    this.googleLoading = false;
    this.error = this.toOauthErrorMessage(event?.data?.reason, event?.data?.description);
  };

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    window.addEventListener("message", this.oauthListener);
    this.checkGoogleStatus();
  }

  ngOnDestroy(): void {
    window.removeEventListener("message", this.oauthListener);
  }

  connectGoogle() {
    this.googleLoading = true;
    this.error = "";
    this.api.startGoogleOAuth().subscribe({
      next: (resp: { url: string }) => {
        window.location.href = resp.url;
      },
      error: () => {
        this.googleLoading = false;
        this.error = this.i18n.t("settings.google.error.generic");
      }
    });
  }

  checkGoogleStatus(done?: (connected: boolean) => void) {
    this.googleLoading = true;
    this.api.getGoogleAuthStatus().subscribe({
      next: (status) => {
        this.googleConnected = status.connected === true;
        this.googleEmail = status.email || "";
        this.googleScopes = status.scopes || [];
        this.googleLoading = false;
        done?.(this.googleConnected);
      },
      error: () => {
        this.googleConnected = false;
        this.googleEmail = "";
        this.googleScopes = [];
        this.googleLoading = false;
        done?.(false);
      }
    });
  }

  disconnectGoogle() {
    this.googleLoading = true;
    this.api.disconnectGoogleAuth().subscribe({
      next: () => {
        this.googleConnected = false;
        this.googleEmail = "";
        this.googleScopes = [];
        this.googleLoading = false;
        this.message = this.i18n.t("settings.google.disconnected");
        setTimeout(() => (this.message = ""), 2000);
      },
      error: () => {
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
    this.message = this.i18n.t("settings.google.saved");
    setTimeout(() => (this.message = ""), 2000);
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
      return this.i18n.t("settings.google.error.accessDenied");
    }
    if (normalizedReason === "invalid_client" || normalizedReason === "unauthorized_client") {
      return this.i18n.t("settings.google.error.client");
    }
    if (normalizedDescription.includes("not completed") || normalizedDescription.includes("not verified")) {
      return this.i18n.t("settings.google.error.notVerified");
    }
    return this.i18n.t("settings.google.error.generic");
  }
}
