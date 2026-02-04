import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { HttpClient } from "@angular/common/http";
import { SettingsService } from "../services/settings.service";
import { DateFormat } from "../settings.model";
import { formatDateTime } from "../../../core/utils/date.util";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-advanced",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './advanced-section.component.html',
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
      select {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        padding: 10px 12px;
      }
      .actions {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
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
      .preview {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--settings-muted);
        font-size: 12px;
      }
      .preview-label {
        font-weight: 600;
      }
      .troubleshoot {
        margin-top: 10px;
        border-top: 1px solid var(--settings-border);
        padding-top: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .trouble-head {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }
      .trouble-title {
        font-weight: 600;
        margin-bottom: 2px;
      }
      .trouble-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .trouble-actions .btn[disabled] {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .trouble-cmd {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 12px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px dashed var(--settings-border);
        background: var(--settings-panel);
        color: var(--settings-text);
      }
      .api-check {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
      }
      .api-check .label {
        font-weight: 600;
        font-size: 12px;
      }
      .report {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      textarea {
        width: 100%;
        border-radius: 10px;
        border: 1px solid var(--settings-border);
        background: var(--settings-surface);
        color: var(--settings-text);
        padding: 10px 12px;
        resize: vertical;
      }
      .report-list {
        display: grid;
        gap: 10px;
      }
      .report-section {
        border: 1px solid var(--settings-border);
        background: var(--settings-panel);
        border-radius: 10px;
        padding: 10px 12px;
      }
      .report-title {
        font-weight: 600;
        margin-bottom: 6px;
      }
      pre {
        margin: 0;
        font-size: 11px;
        white-space: pre;
        overflow-x: auto;
        color: var(--settings-text);
      }
      .error {
        color: var(--danger);
      }
    `
  ]
})
export class AdvancedSectionComponent {
  language = this.settings.snapshot.advanced.language;
  timezone = this.settings.snapshot.advanced.timezone;
  dateFormat: DateFormat = this.settings.snapshot.advanced.dateFormat;
  resetOpen = false;
  preview = formatDateTime(new Date());
  reportOpen = false;
  reportRaw = "";
  reportSections: Array<{ title: string; body: string }> = [];
  status = "";
  healthLoading = false;
  health: { status: string; timestamp: string } | null = null;
  healthError = "";
  doctorLoading = false;
  doctorError = "";
  doctorMeta: { ok: boolean; exitCode: number; durationMs: number } | null = null;

  constructor(private settings: SettingsService, private http: HttpClient, public i18n: I18nService) {}

  saveLanguage() {
    this.settings.setLanguage(this.language);
    this.refreshPreview();
    this.setStatus(this.i18n.t("settings.status.updated"));
  }

  saveTimezone() {
    this.settings.setTimezone(this.timezone);
    this.refreshPreview();
    this.setStatus(this.i18n.t("settings.status.updated"));
  }

  saveDateFormat() {
    this.settings.setDateFormat(this.dateFormat);
    this.refreshPreview();
    this.setStatus(this.i18n.t("settings.status.updated"));
  }

  resetUi() {
    this.settings.resetUi();
    this.refreshPreview();
    this.setStatus(this.i18n.t("settings.advanced.status.resetUi"));
  }

  openReset() {
    this.resetOpen = true;
  }

  closeReset() {
    this.resetOpen = false;
  }

  confirmReset() {
    this.settings.resetApp();
    this.resetOpen = false;
    this.setStatus(this.i18n.t("settings.advanced.status.resetApp"));
  }

  private refreshPreview() {
    this.preview = formatDateTime(new Date());
  }

  copyDoctor() {
    const command = "make doctor";
    navigator.clipboard?.writeText(command);
    this.setStatus(this.i18n.t("settings.advanced.status.commandCopied"));
  }

  toggleReport() {
    this.reportOpen = !this.reportOpen;
    if (this.reportOpen && !this.reportRaw) {
      this.reportSections = [];
    }
  }

  parseReport() {
    const text = this.reportRaw || "";
    const lines = text.split(/\r?\n/);
    const sections: Array<{ title: string; body: string[] }> = [];
    let current: { title: string; body: string[] } | null = null;

    const pushCurrent = () => {
      if (current) sections.push(current);
      current = null;
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("==")) {
        pushCurrent();
        const title = trimmed.replace(/^==\s*/, "").replace(/\s*==$/, "");
        current = { title, body: [] };
        continue;
      }
      if (trimmed.toLowerCase() === "actions recommandees:" || trimmed.toLowerCase() === "actions recommandées:") {
        pushCurrent();
        current = { title: this.i18n.t("settings.advanced.actionsRecommended"), body: [] };
        continue;
      }
      if (!current) {
        current = { title: this.i18n.t("settings.advanced.report"), body: [] };
      }
      current.body.push(line);
    }
    pushCurrent();
    this.reportSections = sections
      .filter((section) => section.body.some((row) => row.trim().length))
      .map((section) => {
        const body = section.body.join("\n");
        const cleaned = body.replace(/^\n+|\n+$/g, "");
        return { title: section.title, body: cleaned };
      });
  }

  runDoctor() {
    this.doctorLoading = true;
    this.doctorError = "";
    this.http.get<{ ok: boolean; exitCode: number; durationMs: number; output: string }>("/settings/doctor").subscribe({
      next: (resp) => {
        this.doctorLoading = false;
        this.doctorMeta = { ok: resp.ok, exitCode: resp.exitCode, durationMs: resp.durationMs };
        this.reportRaw = resp.output || "";
        this.parseReport();
        this.reportOpen = true;
      },
      error: (err) => {
        this.doctorLoading = false;
        this.reportOpen = true;
        const output = typeof err?.error === "string" ? err.error : err?.error?.output;
        if (typeof output === "string" && output.trim()) {
          this.reportRaw = output;
          this.parseReport();
        }
        if (err?.status === 403) {
          this.doctorError = this.i18n.t("settings.advanced.error.adminRequired");
          return;
        }
        if (err?.status === 0) {
          this.doctorError = this.i18n.t("settings.advanced.error.diagnosticOffline");
          return;
        }
        this.doctorError = this.i18n.t("settings.advanced.error.diagnosticFailed");
      }
    });
  }

  checkApi() {
    this.healthLoading = true;
    this.healthError = "";
    this.http.get<{ status: string; timestamp: string }>("/health").subscribe({
      next: (resp) => {
        this.health = resp;
        this.healthLoading = false;
      },
      error: () => {
        this.healthLoading = false;
        this.healthError = this.i18n.t("settings.advanced.error.apiUnavailable");
      }
    });
  }

  private setStatus(message: string) {
    this.status = message;
    setTimeout(() => (this.status = ""), 2000);
  }
}
