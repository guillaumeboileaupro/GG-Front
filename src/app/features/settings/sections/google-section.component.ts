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
  message = "";
  private oauthListener = (event: MessageEvent) => {
    if (event?.data?.type !== "google-oauth") return;
    this.googleConnected = event?.data?.status === "ok";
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
}
